import uuid
from datetime import datetime
from typing import Optional, Dict, Any

from sqlalchemy import JSON, TIMESTAMP
from sqlmodel import Field, SQLModel

from app.utils.utils import cn_now


class JobTaskLogBase(SQLModel):
    task_id: uuid.UUID = Field(foreign_key="job_task.id", index=True)
    actor_id: uuid.UUID = Field(foreign_key="user.id")
    action: str = Field(max_length=64, description="动作，如 create/assign/accept/progress/complete/archive")
    message: Optional[str] = Field(default=None, max_length=2000)
    meta: Optional[Dict[str, Any]] = Field(default=None, sa_type=JSON)


class JobTaskLog(JobTaskLogBase, table=True):
    __tablename__ = "job_task_log"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    created_at: datetime = Field(default_factory=cn_now, sa_type=TIMESTAMP(timezone=True))


class JobTaskLogCreate(JobTaskLogBase):
    pass


class JobTaskLogsPublic(SQLModel):
    data: list[JobTaskLog]
    count: int


