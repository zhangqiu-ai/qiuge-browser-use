import json
import logging
import asyncio
from typing import Dict, Any
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import AsyncSessionDep
from app.db.session import get_session, async_session_maker
from app.core.websocket import connection_manager
from app.core.security import decode_token
from app.models import User
from .schemas import WebSocketMessage
from .service import ChatService

router = APIRouter()
logger = logging.getLogger(__name__)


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
async def websocket_endpoint(
    websocket: WebSocket,
    token: str = Query(None, description="JWT authentication token")
):
    """WebSocket连接端点"""
    user_id = None
    
    try:
        # 验证token (使用临时数据库会话)
        logger.info(f"WebSocket 连接请求，token: {'存在' if token else '缺失'}")
        if not token:
            logger.warning("WebSocket 连接被拒绝：缺少 token")
            await websocket.close(code=4001, reason="Missing token")
            return
        
        # 临时会话用于认证
        async with async_session_maker() as auth_db:
            logger.info(f"正在验证 token...")
            user = await get_user_from_token(token, auth_db)
            user_id = user.id
            logger.info(f"Token 验证成功，用户ID: {user_id}")
            
            # 获取用户群组
            groups = await ChatService.get_user_groups(auth_db, user_id)
        
        # 建立连接
        await connection_manager.connect(websocket, user_id)
        
        # TODO: 加入用户的所有群组 (暂时禁用以简化连接流程)
        # for group in groups:
        #     await connection_manager.join_group(user_id, group.id)
        
        logger.info(f"WebSocket connected for user {user_id}")
        
        # TODO: 发送连接成功消息 (暂时禁用以调试连接问题)
        # welcome_message = WebSocketMessage(
        #     type="connection_established", 
        #     data={"user_id": user_id, "message": "WebSocket连接成功"}
        # )
        # await connection_manager.send_personal_message(user_id, welcome_message.dict())
        
        # 保持连接活跃，类似于JobTasks的方式
        try:
            while True:
                # 使用非阻塞方式检查是否有消息
                try:
                    # 设置超时，避免无限阻塞
                    data = await asyncio.wait_for(websocket.receive_text(), timeout=1.0)
                    message_data = json.loads(data)
                    
                    # 为每个消息创建新的数据库会话
                    async with async_session_maker() as message_db:
                        await handle_websocket_message(user_id, message_data, message_db)
                        
                except asyncio.TimeoutError:
                    # 超时是正常的，继续循环保持连接活跃
                    continue
                except json.JSONDecodeError as e:
                    logger.warning(f"Received invalid JSON from user {user_id}: {e}")
                    # 不尝试发送错误消息，避免无限循环
                except Exception as e:
                    # 减少日志输出，避免霸屏
                    if "not connected" in str(e).lower() or "websocket" in str(e).lower():
                        logger.debug(f"WebSocket connection issue for user {user_id}: {e}")
                        break
                    else:
                        # logger.error(f"Error handling WebSocket message from user {user_id}: {e}")
                        pass
                    # 不尝试发送错误消息，避免无限循环
                    
        except WebSocketDisconnect:
            logger.info(f"WebSocket disconnected normally for user {user_id}")
                
    except Exception as e:
        logger.error(f"WebSocket connection error: {e}")
        if user_id:
            await connection_manager.disconnect(user_id)
        await websocket.close(code=4000, reason="Connection error")
    finally:
        if user_id:
            await connection_manager.disconnect(user_id)
            logger.info(f"WebSocket disconnected for user {user_id}")


async def handle_websocket_message(user_id: str, message_data: Dict[str, Any], db: AsyncSession):
    """处理WebSocket消息"""
    try:
        message_type = message_data.get("type")
        data = message_data.get("data", {})
        
        if message_type == "ping":
            # 心跳消息
            pong_message = WebSocketMessage(
                type="pong",
                data={"timestamp": message_data.get("timestamp")}
            )
            await connection_manager.send_personal_message(user_id, pong_message.dict())
            
        elif message_type == "send_message":
            # 发送聊天消息
            await handle_send_message(user_id, data, db)
            
        elif message_type == "join_group":
            # 加入群组
            group_id = data.get("group_id")
            if group_id:
                await connection_manager.join_group(user_id, group_id)
                
        elif message_type == "leave_group":
            # 离开群组
            group_id = data.get("group_id")
            if group_id:
                await connection_manager.leave_group(user_id, group_id)
                
        elif message_type == "mark_read":
            # 标记消息已读
            message_ids = data.get("message_ids", [])
            if message_ids:
                await ChatService.mark_messages_as_read(db, message_ids, user_id)
                
        elif message_type == "typing":
            # 输入状态
            await handle_typing_status(user_id, data)
            
        else:
            logger.warning(f"Unknown message type: {message_type}")
            
    except Exception as e:
        logger.error(f"Error handling WebSocket message type {message_type}: {e}")
        # 不要重新抛出异常，避免导致WebSocket连接断开


async def handle_send_message(user_id: str, data: Dict[str, Any], db: AsyncSession):
    """处理发送消息"""
    try:
        from .schemas import MessageCreate
        
        message_data = MessageCreate(
            receiver_id=data.get("receiver_id"),
            group_id=data.get("group_id"),
            content=data.get("content"),
            message_type=data.get("message_type", "text"),
            task_id=data.get("task_id")
        )
        
        # 创建消息
        message = await ChatService.create_message(db, message_data, user_id)
        
        # 发送成功确认
        success_message = WebSocketMessage(
            type="message_sent",
            data={
                "id": str(message.id),
                "local_id": data.get("local_id"),  # 客户端临时ID
                "timestamp": message.created_at.isoformat()
            }
        )
        await connection_manager.send_personal_message(user_id, success_message.dict())
        
    except Exception as e:
        logger.error(f"Error sending message via WebSocket: {e}")
        # 发送失败通知
        error_message = WebSocketMessage(
            type="message_send_failed",
            data={
                "local_id": data.get("local_id"),
                "error": str(e)
            }
        )
        await connection_manager.send_personal_message(user_id, error_message.dict())


async def handle_typing_status(user_id: str, data: Dict[str, Any]):
    """处理输入状态"""
    try:
        chat_id = data.get("chat_id")
        chat_type = data.get("chat_type")
        is_typing = data.get("is_typing", False)
        
        if not chat_id or not chat_type:
            return
        
        typing_message = WebSocketMessage(
            type="user_typing",
            data={
                "user_id": user_id,
                "chat_id": chat_id,
                "chat_type": chat_type,
                "is_typing": is_typing
            }
        )
        
        if chat_type == "private":
            # 私聊输入状态
            await connection_manager.send_personal_message(chat_id, typing_message.dict())
        elif chat_type == "group":
            # 群聊输入状态
            await connection_manager.send_group_message(
                chat_id, 
                typing_message.dict(), 
                exclude_user=user_id
            )
            
    except Exception as e:
        logger.error(f"Error handling typing status: {e}")


@router.get("/online-users")
async def get_online_users():
    """获取在线用户列表"""
    try:
        online_users = await connection_manager.get_online_users()
        return {"online_users": online_users, "count": len(online_users)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/group/{group_id}/online-users")
async def get_group_online_users(group_id: str):
    """获取群组中的在线用户"""
    try:
        online_users = await connection_manager.get_group_online_users(group_id)
        return {"online_users": online_users, "count": len(online_users)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
