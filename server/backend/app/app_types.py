from fastapi import FastAPI
from redis.asyncio import Redis
from typing import TypeVar, Optional

# 扩展 FastAPI 的 State 类型
class AppState:
    redis: Redis

# 扩展 FastAPI 类型
class CustomFastAPI(FastAPI):
    state: AppState