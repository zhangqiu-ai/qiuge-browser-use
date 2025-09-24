import uuid
from datetime import datetime
from typing import List, Optional, TYPE_CHECKING

from sqlmodel import SQLModel, Field, Relationship

from app.utils.utils import cn_now
if TYPE_CHECKING:
    from app.models.user import User
    from .chat_message import ChatMessage


class ChatGroupMember(SQLModel, table=True):
    __tablename__ = "chat_group_member"

    group_id: uuid.UUID | None = Field(
        default=None, foreign_key="chat_group.id", primary_key=True
    )
    user_id: uuid.UUID | None = Field(
        default=None, foreign_key="user.id", primary_key=True
    )
    joined_at: datetime | None = Field(default_factory=cn_now)
    role: str = Field(default="member", description="成员角色: owner, admin, member")
    is_muted: bool = Field(default=False, description="是否静音")


class ChatGroup(SQLModel, table=True):
    """聊天群组模型"""

    __tablename__ = "chat_group"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    name: str = Field(max_length=255)
    description: Optional[str] = None
    avatar: Optional[str] = Field(default=None, max_length=500)
    owner_id: uuid.UUID = Field(foreign_key="user.id")

    # 群组设置
    max_members: int = Field(default=500)
    is_public: bool = Field(default=False)
    allow_invite: bool = Field(default=True)

    # 群组状态
    is_active: bool = Field(default=True)

    created_at: datetime = Field(default_factory=cn_now)
    updated_at: datetime = Field(default_factory=cn_now)

    # 关系
    owner: "User" = Relationship(back_populates="owned_groups")
    members: List["User"] = Relationship(link_model=ChatGroupMember)
    messages: List["ChatMessage"] = Relationship(back_populates="group")

