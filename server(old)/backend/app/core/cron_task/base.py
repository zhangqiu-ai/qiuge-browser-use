from typing import Dict, Any, Protocol, runtime_checkable
from abc import ABC, abstractmethod
from typing import Dict, Any, AsyncGenerator
from contextlib import asynccontextmanager
from sqlmodel.ext.asyncio.session import AsyncSession
from sqlmodel import SQLModel
from sqlalchemy.ext.asyncio import create_async_engine
from sqlmodel.ext.asyncio.session import AsyncSession as SQLModelAsyncSession
from sqlalchemy.orm import sessionmaker
from app.core.config import settings
from app.my_logger import log


@runtime_checkable
class Task(Protocol):
    """Task protocol that all tasks must implement"""
    task_id: str
    async def __call__(self, task: Dict[str, Any]) -> Any: ...


class BaseTask(ABC):
    """Base class for all tasks"""

    def __init__(self, task_id: str):
        self.task_id = task_id

    @abstractmethod
    async def __call__(self, task: Dict[str, Any]) -> Any:
        """Execute the strategy"""
        pass


class AsyncTask(BaseTask):
    """异步任务基类"""

    def __init__(self, task_number: str):
        super().__init__(task_number)
        self._engine = None
        self._session_factory = None

    async def _init_db(self):
        """初始化数据库连接"""
        if self._engine is None:
            self._engine = create_async_engine(
                settings.SQLALCHEMY_DATABASE_URI,
                pool_pre_ping=True,
                pool_size=5,
                max_overflow=0,
                echo=False,
            )
            self._session_factory = sessionmaker(
                self._engine,
                class_=SQLModelAsyncSession,
                expire_on_commit=False,
            )

    @asynccontextmanager
    async def get_session(self) -> AsyncGenerator[AsyncSession, None]:
        """创建数据库会话的上下文管理器"""
        if self._session_factory is None:
            await self._init_db()

        session = self._session_factory()
        try:
            yield session
        except Exception as e:
            await session.rollback()
            raise
        finally:
            await session.close()

    async def cleanup(self):
        """清理资源"""
        if self._engine is not None:
            await self._engine.dispose()
            self._engine = None
            self._session_factory = None
