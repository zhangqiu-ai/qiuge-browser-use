from typing import Dict, Optional
from .base import Task, AsyncTask
from app.my_logger import log


class TaskRegistry:
    """Task registry for managing all available tasks"""
    _instance = None
    
    def __init__(self):
        self._tasks: Dict[str, AsyncTask] = {}
    
    @classmethod
    def instance(cls) -> 'TaskRegistry':
        if cls._instance is None:
            cls._instance = cls()
        return cls._instance
    
    def register(self, task: AsyncTask) -> None:
        """Register a task"""
        if not isinstance(task, AsyncTask):
            log.error(f"Cannot register non-async task: {task.task_id}")
            return
            
        if task.task_id in self._tasks:
            log.warning(f"Task {task.task_id} already registered, overwriting")
        self._tasks[task.task_id] = task
        log.info(f"Registered task: {task.task_id}")
    
    def get_task(self, task_id: str) -> Optional[AsyncTask]:
        """Get a task by ID"""
        task = self._tasks.get(task_id)
        if not task:
            log.error(f"Task not found: {task_id}")
        return task
    
    def list_tasks(self) -> Dict[str, AsyncTask]:
        """List all registered tasks"""
        return self._tasks.copy()

# Create singleton instance
registry = TaskRegistry.instance() 