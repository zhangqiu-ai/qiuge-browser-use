from datetime import datetime
import uuid
from typing import Optional, List, TYPE_CHECKING
from sqlmodel import Field, SQLModel, Relationship
from sqlalchemy import JSON
from sqlalchemy import Column
from enum import Enum
from sqlalchemy import Enum as SQLAlchemyEnum
from pydantic import BaseModel

from app.utils.utils import cn_now

if TYPE_CHECKING:
    from .user import User


# Shared properties
class TaskStatus(str, Enum):
    IDLE = "idle"
    RUNNING = "running"
    PAUSED = "paused"
    ERROR = "error"
    FAILED = "failed"


class CronTaskBase(SQLModel):
    task_number: Optional[str] = Field(
        default=None, max_length=255, description="编号"
    )
    name: str = Field(max_length=255, description="任务名称")
    task_tags: Optional[str] = Field(
        default=None, max_length=255, description="任务tags"
    )
    description: Optional[str] = Field(default=None, description="任务描述")
    periodicity: str = Field(max_length=255, description="执行周期")
    parameters: Optional[dict] = Field(
        default=None, description="参数", sa_column=Column(JSON)
    )
    status: TaskStatus = Field(
        default=TaskStatus.IDLE,
        description="状态",
        sa_column=Column(SQLAlchemyEnum(TaskStatus)),
    )
    created_at: datetime = Field(default_factory=cn_now)  # 创建时间
    updated_at: datetime = Field(
        default_factory=cn_now, sa_column_kwargs={"onupdate": cn_now}
    )  # 更新时间


# Properties to receive via API on creation
class CronTaskCreate(CronTaskBase):
    pass


# Properties to receive via API on update
class CronTaskUpdate(SQLModel):
    """更新任务的模型，所有字段都是可选的"""

    task_tags: Optional[str] = None
    task_number: Optional[str] = None
    name: Optional[str] = None
    description: Optional[str] = None
    periodicity: Optional[str] = None
    parameters: Optional[dict] = None
    status: Optional[TaskStatus] = None

    class Config:
        json_schema_extra = {
            "example": {
                "name": "Updated Task Name",
                "description": "Updated task description",
                "periodicity": "1d",
                "status": "running",
            }
        }


# Database model
class CronTask(CronTaskBase, table=True):
    """Cron任务模型"""

    __tablename__ = "cron_task"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    owner_id: uuid.UUID = Field(foreign_key="user.id", ondelete="CASCADE")
    owner: Optional["User"] = Relationship(back_populates="cron_tasks")


# Properties to return via API
class CronTaskPublic(CronTaskBase):
    id: uuid.UUID
    owner_id: uuid.UUID


class CronTasksPublic(SQLModel):
    data: list[CronTaskPublic]
    count: int


class CronTaskResponse(BaseModel):
    """Cron task response model"""

    id: str
    name: str
    description: str
    enabled: bool


class CronTasksResponse(BaseModel):
    """Response model for list of cron tasks"""

    data: List[CronTaskResponse]
    count: int
