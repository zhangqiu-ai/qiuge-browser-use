import asyncio
import json
import uuid
from typing import Dict
from uuid import UUID

from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Query
from app.core.redis.redis import get_redis
from app.my_logger import log

router = APIRouter()

# 存储活跃的WebSocket连接
# {user_id: {websocket_connection_id: WebSocket}}
active_connections: Dict[UUID, Dict[str, WebSocket]] = {}


@router.websocket("/ws/job-tasks")
async def job_tasks_ws(
    websocket: WebSocket,
    user_id: UUID = Query(..., description="The ID of the user connecting"),
):
    await websocket.accept()
    connection_id = str(uuid.uuid4())  # Unique ID for this specific connection
    
    if user_id not in active_connections:
        active_connections[user_id] = {}
    active_connections[user_id][connection_id] = websocket
    log.info(f"WebSocket connected: User {user_id}, Connection {connection_id}. Total connections for user: {len(active_connections[user_id])}")

    redis_client = await get_redis()
    pubsub = redis_client.pubsub()
    await pubsub.subscribe(f"job_task_notifications:{user_id}")
    log.info(f"Subscribed to Redis channel: job_task_notifications:{user_id}")

    try:
        while True:
            # 监听Redis消息
            message = await pubsub.get_message(ignore_subscribe_messages=True, timeout=1)
            if message and message["type"] == "message":
                data = json.loads(message["data"])
                log.info(f"Received Redis message for user {user_id}: {data}")
                # 发送消息到客户端
                await websocket.send_json(data)
            
            # Keep the connection alive, or handle client messages if needed
            # await websocket.receive_text() # If you expect client messages
    except WebSocketDisconnect:
        log.info(f"WebSocket disconnected: User {user_id}, Connection {connection_id}")
    except asyncio.CancelledError:
        log.info(f"WebSocket task cancelled: User {user_id}, Connection {connection_id}")
    except Exception as e:
        log.error(f"WebSocket error for user {user_id}, Connection {connection_id}: {e}")
    finally:
        # 清理连接
        if user_id in active_connections and connection_id in active_connections[user_id]:
            del active_connections[user_id][connection_id]
            if not active_connections[user_id]:
                del active_connections[user_id]
        await pubsub.unsubscribe(f"job_task_notifications:{user_id}")
        log.info(f"Unsubscribed from Redis channel: job_task_notifications:{user_id}")
        log.info(f"Remaining connections for user {user_id}: {len(active_connections.get(user_id, {}))}")


