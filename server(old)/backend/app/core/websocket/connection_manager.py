import json
import asyncio
import logging
from typing import Dict, List, Optional, Set
from uuid import UUID

from fastapi import WebSocket
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.redis.redis import get_redis

logger = logging.getLogger(__name__)


class ConnectionManager:
    """WebSocket连接管理器"""
    
    def __init__(self):
        # 存储用户ID到WebSocket连接的映射
        self.connections: Dict[str, WebSocket] = {}
        # 存储群组ID到用户ID列表的映射
        self.group_members: Dict[str, Set[str]] = {}
        # 存储用户ID到其加入的群组列表的映射
        self.user_groups: Dict[str, Set[str]] = {}
        
    async def connect(self, websocket: WebSocket, user_id: str):
        """建立WebSocket连接"""
        await websocket.accept()
        
        # 如果用户已经有连接，先断开旧连接
        if user_id in self.connections:
            try:
                await self.connections[user_id].close()
            except:
                pass
                
        self.connections[user_id] = websocket
        logger.info(f"User {user_id} connected via WebSocket")
        
        # TODO: 订阅Redis频道以接收消息 (暂时禁用以避免阻塞)
        # await self._subscribe_to_redis_channels(user_id)
        
    async def disconnect(self, user_id: str):
        """断开WebSocket连接"""
        if user_id in self.connections:
            try:
                await self.connections[user_id].close()
            except:
                pass
            del self.connections[user_id]
            
        # 从群组中移除用户
        if user_id in self.user_groups:
            for group_id in self.user_groups[user_id]:
                if group_id in self.group_members:
                    self.group_members[group_id].discard(user_id)
            del self.user_groups[user_id]
            
        logger.info(f"User {user_id} disconnected from WebSocket")
        
    async def join_group(self, user_id: str, group_id: str):
        """用户加入群组"""
        if group_id not in self.group_members:
            self.group_members[group_id] = set()
        if user_id not in self.user_groups:
            self.user_groups[user_id] = set()
            
        self.group_members[group_id].add(user_id)
        self.user_groups[user_id].add(group_id)
        
        logger.info(f"User {user_id} joined group {group_id}")
        
    async def leave_group(self, user_id: str, group_id: str):
        """用户离开群组"""
        if group_id in self.group_members:
            self.group_members[group_id].discard(user_id)
        if user_id in self.user_groups:
            self.user_groups[user_id].discard(group_id)
            
        logger.info(f"User {user_id} left group {group_id}")
        
    async def send_personal_message(self, user_id: str, message: dict):
        """发送个人消息"""
        if user_id in self.connections:
            try:
                await self.connections[user_id].send_text(json.dumps(message))
                return True
            except Exception as e:
                logger.error(f"Failed to send message to user {user_id}: {e}")
                await self.disconnect(user_id)
                return False
        return False
        
    async def send_group_message(self, group_id: str, message: dict, exclude_user: Optional[str] = None):
        """发送群组消息"""
        if group_id not in self.group_members:
            return
            
        disconnected_users = []
        
        for user_id in self.group_members[group_id]:
            if exclude_user and user_id == exclude_user:
                continue
                
            if user_id in self.connections:
                try:
                    await self.connections[user_id].send_text(json.dumps(message))
                except Exception as e:
                    logger.error(f"Failed to send group message to user {user_id}: {e}")
                    disconnected_users.append(user_id)
                    
        # 清理断开的连接
        for user_id in disconnected_users:
            await self.disconnect(user_id)
            
    async def broadcast_message(self, message: dict, exclude_user: Optional[str] = None):
        """广播消息给所有在线用户"""
        disconnected_users = []
        
        for user_id, websocket in self.connections.items():
            if exclude_user and user_id == exclude_user:
                continue
                
            try:
                await websocket.send_text(json.dumps(message))
            except Exception as e:
                logger.error(f"Failed to broadcast message to user {user_id}: {e}")
                disconnected_users.append(user_id)
                
        # 清理断开的连接
        for user_id in disconnected_users:
            await self.disconnect(user_id)
            
    async def get_online_users(self) -> List[str]:
        """获取在线用户列表"""
        return list(self.connections.keys())
        
    async def is_user_online(self, user_id: str) -> bool:
        """检查用户是否在线"""
        return user_id in self.connections
        
    async def get_group_online_users(self, group_id: str) -> List[str]:
        """获取群组中的在线用户"""
        if group_id not in self.group_members:
            return []
            
        return [user_id for user_id in self.group_members[group_id] 
                if user_id in self.connections]
                
    async def _subscribe_to_redis_channels(self, user_id: str):
        """订阅Redis频道"""
        try:
            # 订阅用户个人频道
            personal_channel = f"chat:user:{user_id}"
            await get_redis().subscribe(personal_channel)
            
            # 订阅广播频道
            broadcast_channel = "chat:broadcast"
            await get_redis().subscribe(broadcast_channel)
            
            logger.info(f"Subscribed to Redis channels for user {user_id}")
        except Exception as e:
            logger.error(f"Failed to subscribe to Redis channels for user {user_id}: {e}")
            
    async def handle_redis_message(self, channel: str, message: dict):
        """处理来自Redis的消息"""
        try:
            if channel.startswith("chat:user:"):
                # 个人消息
                user_id = channel.split(":")[-1]
                await self.send_personal_message(user_id, message)
                
            elif channel.startswith("chat:group:"):
                # 群组消息
                group_id = channel.split(":")[-1]
                await self.send_group_message(group_id, message)
                
            elif channel == "chat:broadcast":
                # 广播消息
                await self.broadcast_message(message)
                
            elif channel.startswith("chat:task:"):
                # 任务更新消息
                task_id = channel.split(":")[-1]
                await self._handle_task_update(task_id, message)
                
        except Exception as e:
            logger.error(f"Failed to handle Redis message from {channel}: {e}")
            
    async def _handle_task_update(self, task_id: str, message: dict):
        """处理任务更新消息"""
        # 这里需要从数据库查询哪些群组或用户需要接收这个任务更新
        # 暂时广播给所有在线用户
        await self.broadcast_message(message)


# 全局连接管理器实例
connection_manager = ConnectionManager()
