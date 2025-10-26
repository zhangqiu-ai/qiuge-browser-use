import json
import asyncio
import logging
from typing import Dict, Any

from app.core.redis.redis import get_redis
from .connection_manager import connection_manager

logger = logging.getLogger(__name__)


class RedisMessageHandler:
    """Redis消息处理器"""
    
    def __init__(self):
        self.running = False
        
    async def start(self):
        """启动Redis消息监听"""
        if self.running:
            return
            
        self.running = True
        logger.info("Starting Redis message handler")
        
        # 启动消息监听任务
        asyncio.create_task(self._listen_for_messages())
        
    async def stop(self):
        """停止Redis消息监听"""
        self.running = False
        logger.info("Stopping Redis message handler")
        
    async def _listen_for_messages(self):
        """监听Redis消息"""
        while self.running:
            try:
                # 获取Redis Pub/Sub连接
                redis_client = await get_redis()
                pubsub = redis_client.pubsub()
                
                # 订阅所有聊天相关频道
                await pubsub.psubscribe("chat:*")
                
                while self.running:
                    message = await pubsub.get_message(ignore_subscribe_messages=True)
                    if message:
                        await self._process_message(message)
                    await asyncio.sleep(0.01)  # 避免CPU占用过高
                    
            except Exception as e:
                logger.error(f"Error in Redis message listener: {e}")
                await asyncio.sleep(1)  # 错误后等待1秒重试
                
    async def _process_message(self, message: Dict[str, Any]):
        """处理Redis消息"""
        try:
            channel = message['channel'].decode('utf-8')
            data = json.loads(message['data'].decode('utf-8'))
            
            await connection_manager.handle_redis_message(channel, data)
            
        except Exception as e:
            logger.error(f"Failed to process Redis message: {e}")
            
    async def publish_message(self, channel: str, message: Dict[str, Any]):
        """发布消息到Redis"""
        try:
            redis_client = await get_redis()
            await redis_client.publish(channel, json.dumps(message))
        except Exception as e:
            logger.error(f"Failed to publish message to Redis channel {channel}: {e}")
            
    async def publish_personal_message(self, user_id: str, message: Dict[str, Any]):
        """发布个人消息"""
        channel = f"chat:user:{user_id}"
        await self.publish_message(channel, message)
        
    async def publish_group_message(self, group_id: str, message: Dict[str, Any]):
        """发布群组消息"""
        channel = f"chat:group:{group_id}"
        await self.publish_message(channel, message)
        
    async def publish_broadcast_message(self, message: Dict[str, Any]):
        """发布广播消息"""
        channel = "chat:broadcast"
        await self.publish_message(channel, message)
        
    async def publish_task_update(self, task_id: str, message: Dict[str, Any]):
        """发布任务更新消息"""
        channel = f"chat:task:{task_id}"
        await self.publish_message(channel, message)


# 全局Redis消息处理器实例
redis_handler = RedisMessageHandler()
