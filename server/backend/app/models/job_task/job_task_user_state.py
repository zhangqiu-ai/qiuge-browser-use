import uuid
from datetime import datetime
from typing import TYPE_CHECKING

from sqlmodel import Field, SQLModel, Relationship

from app.utils.utils import cn_now

if TYPE_CHECKING:
    from ..user import User
    from .job_task import JobTask


class JobTaskUserStateBase(SQLModel):
    task_id: uuid.UUID = Field(foreign_key="job_task.id", primary_key=True, index=True, description="任务ID")
    user_id: uuid.UUID = Field(foreign_key="user.id", primary_key=True, index=True, description="用户ID")
    is_read: bool = Field(default=False, description="任务是否已读")
    last_viewed_at: datetime = Field(default_factory=cn_now, description="最后查看时间")


class JobTaskUserState(JobTaskUserStateBase, table=True):
    __tablename__ = "job_task_user_state"

    task: "JobTask" = Relationship(back_populates="user_states")
    user: "User" = Relationship(back_populates="job_task_user_states")


