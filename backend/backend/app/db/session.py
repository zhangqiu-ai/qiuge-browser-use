from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker
from sqlmodel.ext.asyncio.session import AsyncSession
from typing import AsyncGenerator
from sqlalchemy.pool import AsyncAdaptedQueuePool

from app.core.config import settings

# 创建异步引擎
engine = create_async_engine(
    settings.SQLALCHEMY_DATABASE_URI,
    echo=True,
    future=True,
    poolclass=AsyncAdaptedQueuePool,
    pool_pre_ping=True, # 连接池预检查
    pool_recycle=3600, # 连接池回收
    pool_size=5, # 连接池大小
    max_overflow=10 # 连接池最大溢出
)

# 异步会话生成器
async_session_maker = async_sessionmaker(
    engine,
    class_=AsyncSession, # 异步会话类
    expire_on_commit=False, # 提交后过期
    autoflush=False, # 自动刷新
    autocommit=False # 自动提交
)

# 获取异步会话
async def get_session() -> AsyncGenerator[AsyncSession, None]:
    """获取异步会话"""
    async with async_session_maker() as session:
        try:
            yield session
        finally:
            await session.close()

SessionLocal = async_session_maker 