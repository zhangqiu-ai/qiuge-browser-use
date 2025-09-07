import json
import logging
import asyncio
import uuid
from typing import Dict, Any
from uuid import UUID
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Query, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.db.session import async_session_maker
from app.core.security import decode_token
from app.models import User
from .schemas import WebSocketMessage
from .service import ChatService
from app.my_logger import log

router = APIRouter()
logger = logging.getLogger(__name__)

# 存储活跃的WebSocket连接 - 仿照JobTask模式
# {user_id: {connection_id: WebSocket}}
active_chat_connections: Dict[str, Dict[str, WebSocket]] = {}


async def get_user_from_token(token: str, db: AsyncSession) -> User:
    """从token获取用户信息"""
    try:
        logger.info(f"开始解析 token: {token[:20]}...")
        payload = decode_token(token)
        user_id = payload.get("sub")
        logger.info(f"从 token 中解析出 user_id: {user_id}")
        
        if not user_id:
            logger.error("Token 中没有 'sub' 字段")
            raise HTTPException(status_code=401, detail="Invalid token")
        
        from sqlalchemy import select
        query = select(User).where(User.id == user_id)
        result = await db.execute(query)
        user = result.scalar_one_or_none()
        
        if not user:
            logger.error(f"数据库中找不到用户: {user_id}")
            raise HTTPException(status_code=401, detail="User not found")
        
        logger.info(f"成功找到用户: {user.email}")
        return user
        
    except Exception as e:
        logger.error(f"Token 验证失败: {e}")
        logger.error(f"Token 内容: {token}")
        raise HTTPException(status_code=401, detail=f"Invalid token: {str(e)}")


@router.websocket("/ws")
async def chat_websocket_endpoint(
    websocket: WebSocket,
    user_id: str = Query(..., description="用户ID"),
    token: str = Query(..., description="JWT认证token")
):
    """聊天WebSocket连接端点 - 采用JobTask模式"""
    await websocket.accept()
    connection_id = str(uuid.uuid4())
    
    try:
        # 验证token
        async with async_session_maker() as auth_db:
            user = await get_user_from_token(token, auth_db)
            if str(user.id) != user_id:
                await websocket.close(code=4003, reason="User ID mismatch")
                return
                
        # 添加连接到活跃连接字典
        if user_id not in active_chat_connections:
            active_chat_connections[user_id] = {}
        active_chat_connections[user_id][connection_id] = websocket
        
        log.info(f"Chat WebSocket connected: User {user_id}, Connection {connection_id}")
        
        # 订阅用户的Redis频道
        from app.core.redis.redis import get_redis
        redis_client = await get_redis()
        pubsub = redis_client.pubsub()
        await pubsub.subscribe(f"chat_notifications:{user_id}")
        log.info(f"Subscribed to Redis channel: chat_notifications:{user_id}")
        
        # 发送连接确认消息
        await websocket.send_json({
            "type": "connection_established",
            "data": {"user_id": user_id, "message": "聊天WebSocket连接成功"}
        })
        
        try:
            while True:
                # 监听Redis消息
                message = await pubsub.get_message(ignore_subscribe_messages=True, timeout=1)
                if message and message["type"] == "message":
                    data = json.loads(message["data"])
                    # log.info(f"Received Redis chat message for user {user_id}: {data}")
                    # 发送消息到客户端
                    await websocket.send_json(data)
                
                # 处理客户端发来的消息（如果有）
                try:
                    client_message = await asyncio.wait_for(websocket.receive_text(), timeout=0.1)
                    message_data = json.loads(client_message)
                    # log.info(f"Received client message from user {user_id}: {message_data}")
                    
                    # 处理客户端消息
                    async with async_session_maker() as db:
                        await handle_client_message(user_id, message_data, db)
                        
                except asyncio.TimeoutError:
                    # 没有客户端消息，继续循环
                    continue
                except json.JSONDecodeError as e:
                    log.warning(f"Invalid JSON from user {user_id}: {e}")
                    
        except WebSocketDisconnect:
            # log.info(f"Chat WebSocket disconnected: User {user_id}, Connection {connection_id}")
            pass
        except Exception as e:
            log.error(f"Chat WebSocket error for user {user_id}: {e}")
        finally:
            # 清理连接
            if user_id in active_chat_connections and connection_id in active_chat_connections[user_id]:
                del active_chat_connections[user_id][connection_id]
                if not active_chat_connections[user_id]:
                    del active_chat_connections[user_id]
            await pubsub.unsubscribe(f"chat_notifications:{user_id}")
            # log.info(f"Chat WebSocket cleanup completed for user {user_id}")
            
    except Exception as e:
        log.error(f"Chat WebSocket connection error: {e}")
        await websocket.close(code=4000, reason="Connection error")


async def handle_client_message(user_id: str, message_data: Dict[str, Any], db: AsyncSession):
    """处理客户端发送的消息 - 仿照JobTask模式"""
    try:
        message_type = message_data.get("type")
        data = message_data.get("data", {})
        
        # log.info(f"Handling client message: {message_type} from user {user_id}")
        
        if message_type == "send_message":
            # 发送聊天消息
            await handle_send_message_redis(user_id, data, db)
        elif message_type == "mark_read":
            # 标记消息已读
            await handle_mark_messages_read(user_id, data, db)
        elif message_type == "ping":
            # 心跳消息 - 回复pong
            from app.core.redis.redis import get_redis
            redis_client = await get_redis()
            await redis_client.publish(
                f"chat_notifications:{user_id}",
                json.dumps({
                    "type": "pong",
                    "data": {"timestamp": data.get("timestamp")}
                })
            )
        else:
            log.warning(f"Unknown client message type: {message_type}")
            
    except Exception as e:
        log.error(f"Error handling client message from user {user_id}: {e}")


async def handle_mark_messages_read(user_id: str, data: Dict[str, Any], db: AsyncSession):
    """处理标记消息已读 - WebSocket版本"""
    try:
        message_ids = data.get("message_ids", [])
        if not message_ids:
            log.warning(f"User {user_id} sent empty message_ids for mark_read")
            return
        
        log.info(f"User {user_id} marking messages as read: {message_ids}")
        
        # 调用ChatService标记消息为已读
        from .service import ChatService
        updated_count = await ChatService.mark_messages_as_read(db, message_ids, user_id)
        
        log.info(f"Successfully marked {updated_count} messages as read for user {user_id}")
        
        # 发送已读状态更新通知
        await ChatService._send_read_status_update_safe(user_id, message_ids)
        
    except Exception as e:
        log.error(f"Error handling mark_read via WebSocket from user {user_id}: {e}")
        # 发送错误通知给客户端
        try:
            from app.core.redis.redis import get_redis
            redis_client = await get_redis()
            
            error_message = {
                "type": "mark_read_failed",
                "data": {
                    "error": "标记已读失败，请重试",
                    "message_ids": data.get("message_ids", [])
                }
            }
            await redis_client.publish(
                f"chat_notifications:{user_id}",
                json.dumps(error_message)
            )
        except Exception as notify_error:
            log.error(f"Failed to send mark_read error notification: {notify_error}")


async def handle_send_message_redis(user_id: str, data: Dict[str, Any], db: AsyncSession):
    """处理发送消息 - 简化版本，避免WebSocket中的复杂数据库操作"""
    try:
        # log.info(f"Handling send_message from user {user_id}: {data}")
        
        # 立即回复WebSocket消息发送失败，引导用户使用HTTP API
        from app.core.redis.redis import get_redis
        redis_client = await get_redis()
        
        error_message = {
            "type": "message_send_failed",
            "data": {
                "local_id": data.get("local_id"),
                "error": "WebSocket消息发送暂不可用，请使用聊天界面发送"
            }
        }
        await redis_client.publish(
            f"chat_notifications:{user_id}",
            json.dumps(error_message)
        )
        
    except Exception as e:
        log.error(f"Error handling send_message via WebSocket from user {user_id}: {e}")


@router.get("/online-users")
async def get_online_users():
    """获取在线用户列表"""
    try:
        online_users = list(active_chat_connections.keys())
        return {"online_users": online_users, "count": len(online_users)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/group/{group_id}/online-users")
async def get_group_online_users(group_id: str):
    """获取群组中的在线用户"""
    try:
        # TODO: 实现群组在线用户查询
        return {"online_users": [], "count": 0}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
