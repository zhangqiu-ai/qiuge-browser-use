import uuid
from datetime import datetime
from typing import Optional, List, Dict, Any, TYPE_CHECKING

from sqlalchemy import JSON, TIMESTAMP, ForeignKey
from sqlmodel import Field, SQLModel, Relationship

from app.utils.utils import cn_now

if TYPE_CHECKING:
    from ..user import User
    from .job_task import JobTask


class JobTaskLogBase(SQLModel):
    task_id: uuid.UUID = Field(foreign_key="job_task.id", index=True, description="关联的任务ID")
    user_id: uuid.UUID = Field(foreign_key="user.id", index=True, description="操作用户ID")
    log_type: str = Field(max_length=50, description="日志类型 (e.g., 'create', 'accept', 'complete', 'archive')")
    content: Optional[str] = Field(default=None, max_length=2000, description="日志内容或备注")
    images: List[Dict[str, Any]] = Field(
        default=[],
        sa_type=JSON,
        description="图片列表，格式：[{name: str, base64: str, type: str, size: int, upload_time: str}]"
    )
    created_at: datetime = Field(default_factory=cn_now, description="创建时间")


class JobTaskLogCreate(JobTaskLogBase):
    pass


class JobTaskLogPublic(JobTaskLogBase):
    id: uuid.UUID
    user: Optional["User"] = None  # For eager loading user info


class JobTaskLog(JobTaskLogBase, table=True):
    __tablename__ = "job_task_log"
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)

    task: "JobTask" = Relationship(back_populates="logs")
    user: "User" = Relationship(back_populates="job_task_logs")


