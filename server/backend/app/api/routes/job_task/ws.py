from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Query, Request
import json
from app.core.redis.redis import get_redis

router = APIRouter()


@router.websocket("/ws/job-tasks")
async def job_tasks_ws(websocket: WebSocket, request: Request, user_id: str = Query(...)):
    await websocket.accept()
    redis = await get_redis(request)
    pubsub = redis.pubsub()
    channel = f"job_tasks:user:{user_id}"
    await pubsub.subscribe(channel)
    try:
        while True:
            message = await pubsub.get_message(ignore_subscribe_messages=True, timeout=10.0)
            if message and message.get("type") == "message":
                data = message.get("data")
                try:
                    payload = json.loads(data)
                except Exception:
                    payload = {"type": "raw", "data": data}
                await websocket.send_json(payload)
    except WebSocketDisconnect:
        pass
    finally:
        try:
            await pubsub.unsubscribe(channel)
            await pubsub.close()
        except Exception:
            pass


