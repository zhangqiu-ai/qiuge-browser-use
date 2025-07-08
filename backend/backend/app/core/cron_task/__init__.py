"""Scheduler package"""
from .base import Task, AsyncTask
from .registry import registry
from .cron_task import scheduler
from . import tasks  # This will trigger the auto-registration

__all__ = [
    'cron_task',
    'registry',
    'Task',
    'AsyncTask',
]
