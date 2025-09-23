import asyncio
import json
import uuid
from typing import Dict
from uuid import UUID

from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Query
from app.core.redis.redis import get_redis
from app.my_logger import log

router = APIRouter()

# 存储活跃的系统状态 WebSocket 连接
# {user_id: {websocket_connection_id: WebSocket}}
active_system_connections: Dict[UUID, Dict[str, WebSocket]] = {}


@router.websocket("/ws/system-status")
async def system_status_ws(
    websocket: WebSocket,
    user_id: UUID = Query(..., description="The ID of the user connecting"),
):
    await websocket.accept()
    connection_id = str(uuid.uuid4())  # Unique ID for this specific connection
    
    if user_id not in active_system_connections:
        active_system_connections[user_id] = {}
    active_system_connections[user_id][connection_id] = websocket
    log.info(f"SystemStatus WebSocket connected: User {user_id}, Connection {connection_id}. Total connections for user: {len(active_system_connections[user_id])}")

    redis_client = await get_redis()
    pubsub = redis_client.pubsub()
    await pubsub.subscribe(f"system_status_notifications:{user_id}")
    log.info(f"Subscribed to Redis channel: system_status_notifications:{user_id}")

    try:
        while True:
            # 监听Redis消息
            message = await pubsub.get_message(ignore_subscribe_messages=True, timeout=1)
            if message and message["type"] == "message":
                data = json.loads(message["data"])
                log.info(f"Received Redis system status message for user {user_id}: {data}")
                # 发送消息到客户端
                await websocket.send_json(data)
            
            # 监听客户端消息（如心跳）
            try:
                # 非阻塞接收消息
                client_message = await asyncio.wait_for(
                    websocket.receive_text(), timeout=0.1
                )
                client_data = json.loads(client_message)
                
                if client_data.get("type") == "HEARTBEAT":
                    log.debug(f"Received heartbeat from user {user_id}")
                    # 响应心跳
                    await websocket.send_json({
                        "type": "HEARTBEAT_ACK",
                        "timestamp": client_data.get("timestamp"),
                        "server_time": asyncio.get_event_loop().time()
                    })
                elif client_data.get("type") == "SYSTEM_HEALTH_REQUEST":
                    # 系统健康检查请求
                    health_status = await get_system_health()
                    await websocket.send_json({
                        "type": "SYSTEM_HEALTH_CHECK",
                        "payload": health_status
                    })
                    
            except asyncio.TimeoutError:
                # 没有收到客户端消息，继续循环
                continue
            except json.JSONDecodeError:
                log.warning(f"Invalid JSON received from user {user_id}")
                continue
            
    except WebSocketDisconnect:
        log.info(f"SystemStatus WebSocket disconnected: User {user_id}, Connection {connection_id}")
    except asyncio.CancelledError:
        log.info(f"SystemStatus WebSocket task cancelled: User {user_id}, Connection {connection_id}")
    except Exception as e:
        log.error(f"SystemStatus WebSocket error for user {user_id}, Connection {connection_id}: {e}")
    finally:
        # 清理连接
        if user_id in active_system_connections and connection_id in active_system_connections[user_id]:
            del active_system_connections[user_id][connection_id]
            if not active_system_connections[user_id]:
                del active_system_connections[user_id]
        await pubsub.unsubscribe(f"system_status_notifications:{user_id}")
        log.info(f"Unsubscribed from Redis channel: system_status_notifications:{user_id}")
        log.info(f"Remaining system status connections for user {user_id}: {len(active_system_connections.get(user_id, {}))}")


async def get_system_health():
    """获取系统健康状态"""
    try:
        redis_client = await get_redis()
        # 检查Redis连接
        redis_status = await redis_client.ping()
        
        # 可以添加更多健康检查项
        health_data = {
            "timestamp": asyncio.get_event_loop().time(),
            "services": {
                "redis": "healthy" if redis_status else "unhealthy",
                "database": "healthy",  # 这里可以添加数据库检查
                "api": "healthy"
            },
            "uptime": asyncio.get_event_loop().time(),  # 简化的运行时间
            "active_connections": sum(len(conns) for conns in active_system_connections.values())
        }
        
        return health_data
    except Exception as e:
        log.error(f"Error checking system health: {e}")
        return {
            "timestamp": asyncio.get_event_loop().time(),
            "services": {
                "redis": "unhealthy",
                "database": "unknown",
                "api": "degraded"
            },
            "error": str(e)
        }


async def broadcast_system_status(message_type: str, payload: dict, target_users: list = None):
    """广播系统状态消息到指定用户或所有用户"""
    redis_client = await get_redis()
    
    message = {
        "type": message_type,
        "payload": payload,
        "timestamp": asyncio.get_event_loop().time()
    }
    
    if target_users:
        # 发送给指定用户
        for user_id in target_users:
            await redis_client.publish(
                f"system_status_notifications:{user_id}", 
                json.dumps(message)
            )
    else:
        # 发送给所有连接的用户
        for user_id in active_system_connections.keys():
            await redis_client.publish(
                f"system_status_notifications:{user_id}", 
                json.dumps(message)
            )
    
    log.info(f"Broadcasted system status message: {message_type} to {len(target_users) if target_users else len(active_system_connections)} users")