import uuid
from pydantic import EmailStr
from sqlmodel import Field, Relationship, SQLModel, LargeBinary
from sqlalchemy import JSON
from .item import Item
from typing import List, Optional, TYPE_CHECKING
from datetime import datetime

if TYPE_CHECKING:
    from .cron_task import CronTask
    from .role.role import Role
    from .position.position import UserPosition
    from .job_task.job_task_log import JobTaskLog
    from .job_task.job_task_user_state import JobTaskUserState
    from .chat.chat_message import ChatMessage
    from .chat.chat_group import ChatGroup, ChatGroupMember
    from .user_setting import UserSetting
    from .task_template import TaskTemplate


# Shared properties
class UserBase(SQLModel):
    email: EmailStr = Field(unique=True, index=True, max_length=255)
    is_active: bool = True
    is_superuser: bool = False
    is_admin: bool = False
    username: str | None = Field(default=None, max_length=255)
    nickname: str | None = Field(default=None, max_length=64)
    wxid: str | None = Field(default=None, max_length=64, index=True)
    avatar: bytes | None = Field(default=None, sa_type=LargeBinary)  # Binary image data
    employee_id: str | None = Field(default=None, max_length=50)  # 工号


# Properties to receive via API on creation
class UserCreate(UserBase):
    password: str = Field(min_length=8, max_length=40)


class UserRegister(SQLModel):
    email: EmailStr = Field(max_length=255)
    password: str = Field(min_length=8, max_length=40)
    is_admin: bool = False
    username: str | None = Field(default=None, max_length=255)


# Properties to receive via API on update, all are optional
class UserUpdate(UserBase):
    email: EmailStr | None = Field(default=None, max_length=255)  # type: ignore
    password: str | None = Field(default=None, min_length=8, max_length=40)
    is_admin: bool | None = Field(default=None)
    avatar: str | None = Field(
        default=None, max_length=255
    )  # URL to user's avatar image
    nickname: str | None = Field(default=None, max_length=64)
    employee_id: str | None = Field(default=None, max_length=50)


class UserUpdateMe(SQLModel):
    username: str | None = Field(default=None, max_length=255)
    email: EmailStr | None = Field(default=None, max_length=255)
    is_admin: bool | None = Field(default=None)
    avatar: str | None = Field(
        default=None, max_length=255
    )  # URL to user's avatar image
    nickname: str | None = Field(default=None, max_length=64)
    employee_id: str | None = Field(default=None, max_length=50)


class UpdatePassword(SQLModel):
    current_password: str = Field(min_length=8, max_length=40)
    new_password: str = Field(min_length=8, max_length=40)


# Database model
class User(UserBase, table=True):
    """用户模型"""

    __tablename__ = "user"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    is_admin: bool = False
    hashed_password: str
    role_id: Optional[uuid.UUID] = Field(default=None, foreign_key="role.id")
    role: Optional["Role"] = Relationship(back_populates="users")
    permissions: Optional[List[str]] = Field(
        default=[], sa_type=JSON, description="用户扩展权限列表（不包含角色权限）"
    )
    items: List[Item] = Relationship(back_populates="owner", cascade_delete=True)

    cron_tasks: List["CronTask"] = Relationship(
        back_populates="owner", cascade_delete=True
    )
    
    # 职务关联
    positions: List["UserPosition"] = Relationship(back_populates="user")
    
    # 任务关联
    job_task_logs: List["JobTaskLog"] = Relationship(back_populates="user")
    job_task_user_states: List["JobTaskUserState"] = Relationship(back_populates="user")
    
    # 聊天关联
    sent_messages: List["ChatMessage"] = Relationship(
        back_populates="sender", 
        sa_relationship_kwargs={"foreign_keys": "[ChatMessage.sender_id]"}
    )
    received_messages: List["ChatMessage"] = Relationship(
        back_populates="receiver",
        sa_relationship_kwargs={"foreign_keys": "[ChatMessage.receiver_id]"}
    )
    owned_groups: List["ChatGroup"] = Relationship(back_populates="owner")
    # joined_groups 关系将在运行时配置以避免循环导入
    # 参见 chat_group.py 中的相应配置
    
    # 用户设置关联
    user_settings: List["UserSetting"] = Relationship(back_populates="user", cascade_delete=True)
    
    # 任务模板关联
    created_task_templates: List["TaskTemplate"] = Relationship(back_populates="created_by")

    def get_all_permissions(self) -> List[str]:
        """获取用户的所有权限（角色权限 + 扩展权限）"""
        all_permissions = set()
        
        # 添加角色权限
        if self.role and self.role.permissions:
            all_permissions.update(self.role.permissions)
        
        # 添加用户扩展权限
        if self.permissions:
            all_permissions.update(self.permissions)
        
        return list(all_permissions)
    
    def has_permission(self, permission: str) -> bool:
        """检查用户是否具有指定权限（包括角色权限和扩展权限）"""
        all_permissions = self.get_all_permissions()
        return permission in all_permissions
    
    def has_any_permission(self, permissions: List[str]) -> bool:
        """检查用户是否具有任意一个权限"""
        return any(self.has_permission(perm) for perm in permissions)
    
    def has_all_permissions(self, permissions: List[str]) -> bool:
        """检查用户是否具有所有权限"""
        return all(self.has_permission(perm) for perm in permissions)


# Properties to return via API
class RolePublic(SQLModel):
    id: uuid.UUID
    name: str
    description: Optional[str] = None


class PositionPublic(SQLModel):
    id: uuid.UUID
    name: str
    type: str
    level: str
    department: Optional[str] = None
    is_primary: bool
    start_date: datetime
    end_date: Optional[datetime] = None


class UserPublic(SQLModel):
    model_config = {"arbitrary_types_allowed": True}

    id: uuid.UUID
    email: EmailStr
    is_active: bool
    is_superuser: bool | None = None
    is_admin: bool | None = None
    username: str | None = None
    wxid: str | None = None
    has_avatar: bool = Field(
        default=False
    )  # Instead of binary data, just indicate if avatar exists
    nickname: str | None = None
    employee_id: str | None = None
    role_id: Optional[uuid.UUID] = None
    role: Optional[RolePublic] = None
    permissions: List[str] = Field(default=[], description="用户所有权限列表（角色权限+扩展权限）")
    positions: List[PositionPublic] = Field(default=[], description="用户职务列表")


# 公开用户信息模型（仅包含安全的公开字段）
class UserPublicBasic(SQLModel):
    id: uuid.UUID
    username: str | None = None
    nickname: str | None = None
    has_avatar: bool = Field(default=False)
    employee_id: str | None = None


class UsersPublic(SQLModel):
    data: list[UserPublic]
    count: int


class UsersPublicBasic(SQLModel):
    data: list[UserPublicBasic]
    count: int
