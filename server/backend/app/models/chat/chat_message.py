import uuid
import enum
from datetime import datetime
from typing import Optional, List, TYPE_CHECKING

from sqlmodel import SQLModel, Field, Relationship
from sqlalchemy import JSON

from app.utils.utils import cn_now

if TYPE_CHECKING:
    from ..user import User
    from .chat_group import ChatGroup
    from ..job_task.job_task import JobTask



class MessageType(str, enum.Enum):
    TEXT = "text"
    IMAGE = "image"
    FILE = "file"
    AUDIO = "audio"
    VIDEO = "video"
    TASK = "task"
    REFERENCE = "reference"


class ChatMessage(SQLModel, table=True):
    """聊天消息模型"""

    __tablename__ = "chat_message"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    sender_id: uuid.UUID = Field(foreign_key="user.id")
    receiver_id: Optional[uuid.UUID] = Field(default=None, foreign_key="user.id")
    group_id: Optional[uuid.UUID] = Field(default=None, foreign_key="chat_group.id")
    content: Optional[str] = None
    message_type: MessageType = Field(default=MessageType.TEXT)

    # 文件相关字段
    file_url: Optional[str] = Field(default=None, max_length=500)
    file_name: Optional[str] = Field(default=None, max_length=255)
    file_size: Optional[int] = None
    file_type: Optional[str] = Field(default=None, max_length=100)

    # 任务引用
    task_id: Optional[uuid.UUID] = Field(default=None, foreign_key="job_task.id")

    # 数据引用字段
    reference_type: Optional[str] = Field(default=None, max_length=50, description="引用类型")
    reference_id: Optional[str] = Field(default=None, max_length=50, description="引用的数据ID")
    reference_data: Optional[dict] = Field(default=None, sa_type=JSON, description="引用时的数据快照")

    # 已读状态
    read_by: List[str] = Field(default_factory=list, sa_type=JSON, description="已读用户ID列表")

    # 消息状态
    is_deleted: bool = Field(default=False)
    is_recalled: bool = Field(default=False)

    created_at: datetime = Field(default_factory=cn_now)
    updated_at: datetime = Field(default_factory=cn_now)

    # 关系
    sender: "User" = Relationship(
        back_populates="sent_messages",
        sa_relationship_kwargs={"foreign_keys": "[ChatMessage.sender_id]"}
    )
    receiver: Optional["User"] = Relationship(
        back_populates="received_messages",
        sa_relationship_kwargs={"foreign_keys": "[ChatMessage.receiver_id]"}
    )
    group: Optional["ChatGroup"] = Relationship(back_populates="messages")
    task: Optional["JobTask"] = Relationship(back_populates="chat_messages")

    def __repr__(self) -> str:
        return f"<ChatMessage(id={self.id}, sender_id={self.sender_id}, type={self.message_type})>"
