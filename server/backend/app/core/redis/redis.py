import redis.asyncio as redis
from fastapi import Request
from app.core.config import settings
from redis.asyncio import Redis
from typing import cast
from app.app_types import CustomFastAPI
from app.my_logger import log

_redis_client: redis.Redis | None = None

async def init_redis() -> redis.Redis:
    """Initialize Redis client with error handling"""
    global _redis_client
    try:
        if not _redis_client:
            _redis_client = redis.from_url(
                settings.REDIS_URL,
                decode_responses=True,
                encoding="utf-8",
                socket_timeout=5,
                retry_on_timeout=True
            )
            await _redis_client.ping()
            log.success(f"Redis connected successfully at {settings.REDIS_SERVER}:{settings.REDIS_PORT}")
        return _redis_client
    except Exception as e:
        log.error(f"Redis connection error: {str(e)}")
        raise

async def close_redis() -> None:
    """Safely close Redis connection"""
    global _redis_client
    try:
        if _redis_client:
            await _redis_client.close()
            _redis_client = None
            log.success("Redis connection closed successfully")
    except Exception as e:
        log.error(f"Error closing Redis connection: {str(e)}")
        raise

async def get_redis(request: Request = None) -> Redis:
    """
    Get Redis client instance from FastAPI app state or global client
    
    Args:
        request: FastAPI request object (optional)
    
    Returns:
        Redis: Redis client instance
    
    Raises:
        RuntimeError: If Redis is not initialized
    """
    if request:
        app = cast(CustomFastAPI, request.app)
        if not app.state.redis:
            raise RuntimeError("Redis client not initialized")
        return app.state.redis
    else:
        # For WebSocket or other contexts without request
        if not _redis_client:
            raise RuntimeError("Redis client not initialized")
        return _redis_client
