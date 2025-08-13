import uuid
from datetime import datetime
from typing import Optional

from sqlalchemy import TIMESTAMP, UniqueConstraint
from sqlmodel import Field, SQLModel

from app.utils.utils import cn_now


class JobTaskUserStateBase(SQLModel):
    task_id: uuid.UUID = Field(foreign_key="job_task.id", index=True)
    user_id: uuid.UUID = Field(foreign_key="user.id", index=True)
    is_unread: bool = Field(default=True)
    last_notified_at: Optional[datetime] = Field(default=None, sa_type=TIMESTAMP(timezone=True))


class JobTaskUserState(JobTaskUserStateBase, table=True):
    __tablename__ = "job_task_user_state"
    __table_args__ = (
        UniqueConstraint("task_id", "user_id", name="uq_job_task_user_state_task_user"),
    )

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    created_at: datetime = Field(default_factory=cn_now, sa_type=TIMESTAMP(timezone=True))
    updated_at: datetime = Field(default_factory=cn_now, sa_type=TIMESTAMP(timezone=True))


class JobTaskUserStatePublic(JobTaskUserStateBase):
    id: uuid.UUID
    created_at: datetime
    updated_at: datetime


