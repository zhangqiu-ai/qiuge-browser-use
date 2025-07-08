from app.models.cron_task import CronTask
from apscheduler.schedulers.background import BackgroundScheduler
from sqlmodel import select, SQLModel
from sqlmodel.ext.asyncio.session import AsyncSession
from sqlalchemy.ext.asyncio import create_async_engine
from sqlmodel.ext.asyncio.session import AsyncSession as SQLModelAsyncSession
from sqlalchemy.orm import sessionmaker
from pytz import timezone
import asyncio
import sys
from typing import Dict, Any, AsyncGenerator
from contextlib import asynccontextmanager

from app.models import CronTask as CronTaskModel
from app.core.config import settings
from app.core.db import async_session
from app.my_logger import log
from .registry import registry
from .base import AsyncTask


class CronTaskScheduler:
    _instance = None
    _lock = asyncio.Lock()
    
    def __init__(self):
        self.scheduler = BackgroundScheduler(timezone=timezone('Asia/Shanghai'))
        self._event_loop = None
        self._engine = None
        self._session_factory = None
    
    @classmethod
    async def instance(cls):
        if cls._instance is None:
            async with cls._lock:
                if cls._instance is None:
                    cls._instance = cls()
                    await cls._instance.initialize()
        return cls._instance
    
    async def initialize(self):
        """Initialize the scheduler"""
        if sys.platform == 'win32':
            asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
        self._event_loop = asyncio.get_event_loop()
        await self._load_jobs()
    
    async def _load_jobs(self):
        """Load jobs from database"""
        async with async_session() as session:
            tasks = await self._get_all_tasks(session)
            existing_job_ids = {job.id for job in self.scheduler.get_jobs()}
            
            for task in tasks:
                if str(task.id) not in existing_job_ids and task.status == 'running':
                    await self._add_job(task)
    
    @staticmethod
    async def _get_all_tasks(session: AsyncSession) -> list[CronTaskModel]:
        """Get all tasks from database"""
        stmt = select(CronTaskModel)
        result = await session.exec(stmt)
        return result.all()
    
    async def _add_job(self, task: CronTaskModel):
        """Add a job to the scheduler"""
        try:
            task_dict = self._task_to_dict(task)
            cron_kwargs = self._parse_cron_string(task.periodicity)
            
            self.scheduler.add_job(
                self._execute_wrapper,
                'cron',
                id=str(task.id),
                replace_existing=True,
                args=[task_dict],
                **cron_kwargs
            )
            log.success(f"任务 {task.id} 加载成功")
        except Exception as e:
            log.error(f"加载任务 {task.id} 失败: {e}")
    
    def _execute_wrapper(self, task: Dict[str, Any]):
        """Execute wrapper for APScheduler"""
        try:
            task = registry.get_task(task["task_number"])
            if not task:
                log.error(f"任务未找到: {task['task_number']}")
                return
            
            if not isinstance(task, AsyncTask):
                log.error(f"不支持的任务类型: {task['task_number']} - 只支持异步任务")
                return
                
            # 创建新的事件循环
            loop = asyncio.new_event_loop()
            asyncio.set_event_loop(loop)
            
            try:
                # 在新的事件循环中运行任务
                loop.run_until_complete(self._run_async_task(task, task))
            except Exception as e:
                log.error(f"任务执行异常: {e}")
                try:
                    loop.run_until_complete(self._update_task_status(task["id"], "error"))
                except Exception as update_error:
                    log.error(f"更新任务状态失败: {update_error}")
            finally:
                try:
                    # 确保关闭所有挂起的任务
                    pending = asyncio.all_tasks(loop)
                    if pending:
                        loop.run_until_complete(asyncio.gather(*pending, return_exceptions=True))
                finally:
                    loop.close()
                    asyncio.set_event_loop(None)
                        
        except Exception as e:
            log.error(f"任务执行异常: {e}")
            try:
                loop = asyncio.new_event_loop()
                asyncio.set_event_loop(loop)
                try:
                    loop.run_until_complete(self._update_task_status(task["id"], "error"))
                finally:
                    loop.close()
                    asyncio.set_event_loop(None)
            except Exception as e:
                log.error(f"更新任务状态失败: {e}")
    
    async def _run_async_task(self, task: AsyncTask, task_dict: Dict[str, Any]):
        """Run async task in isolated context"""
        try:
            await task(task_dict)
        except Exception as e:
            log.error(f"异步任务执行失败: {e}")
            await self._update_task_status(task["id"], "error")
            if task.get("auto_pause", False):
                self.remove_job(task["id"])
    
    @staticmethod
    def _task_to_dict(task: CronTaskModel) -> Dict[str, Any]:
        """Convert task model to dictionary"""
        return {
            "id": str(task.id),
            "name": task.name,
            "task_number": task.task_number,
            "task_tags": task.task_tags,
            "periodicity": task.periodicity,
            "parameters": task.parameters,
            "status": task.status
        }
    
    @staticmethod
    def _parse_cron_string(cron_str: str) -> Dict[str, str]:
        """Parse cron expression"""
        parts = cron_str.replace("?", "*").strip().split()
        if len(parts) not in (5, 6, 7):
            raise ValueError("Invalid cron format")
        
        field_map = {
            5: ["minute", "hour", "day", "month", "day_of_week"],
            6: ["second", "minute", "hour", "day", "month", "day_of_week"],
            7: ["second", "minute", "hour", "day", "month", "day_of_week", "year"]
        }
        return dict(zip(field_map[len(parts)], parts))
    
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
                expire_on_commit=False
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

    async def _update_task_status(self, task_id: str, status: str):
        """Update task status in database"""
        async with self.get_session() as session:
            async with session.begin():
                task = await session.get(CronTask, task_id)
                if task:
                    task.status = status
                    log.success(f"任务状态已更新: {task_id} => {status}")
                else:
                    log.warning(f"任务不存在: {task_id}")
    
    async def start(self):
        """Start the scheduler"""
        if not self.scheduler.running:
            await self.initialize()  # Ensure initialization before starting
            self.scheduler.start()
            log.success("任务调度器已启动")
    
    def shutdown(self, wait: bool = False):
        """Shutdown the scheduler
        
        Args:
            wait: If True, waits for all currently executing jobs to finish
        """
        if self.scheduler.running:
            self.scheduler.remove_all_jobs()
            self.scheduler.shutdown(wait=wait)
            log.success("任务调度器已关闭")
    
    def remove_job(self, job_id: str):
        """Remove a job from the scheduler"""
        try:
            self.scheduler.remove_job(job_id)
            log.info(f"任务已移除: {job_id}")
        except Exception as e:
            log.error(f"移除任务失败: {e}")
    
    async def cleanup_orphaned_jobs(self):
        """Clean up orphaned jobs"""
        async with async_session() as session:
            db_tasks = await self._get_all_tasks(session)
            db_ids = {str(task.id) for task in db_tasks}
            
            for job in self.scheduler.get_jobs():
                if job.id not in db_ids:
                    self.remove_job(job.id)
                    log.info(f"已清理孤儿任务: {job.id}")

# 创建全局调度器实例
scheduler = CronTaskScheduler()