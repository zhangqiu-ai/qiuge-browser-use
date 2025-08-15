import json
import logging
from typing import Dict, Any
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import AsyncSessionDep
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
        payload = decode_token(token)
        user_id = payload.get("sub")
        
        if not user_id:
            raise HTTPException(status_code=401, detail="Invalid token")
        
        from sqlalchemy import select
        query = select(User).where(User.id == user_id)
        result = await db.execute(query)
        user = result.scalar_one_or_none()
        
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        
        return user
        
    except Exception as e:
        logger.error(f"Error getting user from token: {e}")
        raise HTTPException(status_code=401, detail="Invalid token")


@router.websocket("/ws")
async def websocket_endpoint(
    websocket: WebSocket,
    db: AsyncSessionDep,
    token: str = None
):
    """WebSocket连接端点"""
    user_id = None
    
    try:
        # 验证token
        if not token:
            await websocket.close(code=4001, reason="Missing token")
            return
        
        user = await get_user_from_token(token, db)
        user_id = user.id
        
        # 建立连接
        await connection_manager.connect(websocket, user_id)
        
        # 加入用户的所有群组
        groups = await ChatService.get_user_groups(db, user_id)
        for group in groups:
            await connection_manager.join_group(user_id, group.id)
        
        logger.info(f"WebSocket connected for user {user_id}")
        
        # 发送连接成功消息
        welcome_message = WebSocketMessage(
            type="connection_established",
            data={"user_id": user_id, "message": "WebSocket连接成功"}
        )
        await connection_manager.send_personal_message(user_id, welcome_message.dict())
        
        # 监听消息
        while True:
            try:
                # 接收客户端消息
                data = await websocket.receive_text()
                message_data = json.loads(data)
                
                await handle_websocket_message(user_id, message_data, db)
                
            except WebSocketDisconnect:
                break
            except json.JSONDecodeError:
                error_message = WebSocketMessage(
                    type="error",
                    data={"message": "Invalid JSON format"}
                )
                await connection_manager.send_personal_message(user_id, error_message.dict())
            except Exception as e:
                logger.error(f"Error handling WebSocket message: {e}")
                error_message = WebSocketMessage(
                    type="error",
                    data={"message": "消息处理失败"}
                )
                await connection_manager.send_personal_message(user_id, error_message.dict())
                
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
        raise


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
                "id": message.id,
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
