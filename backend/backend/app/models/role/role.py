import uuid
from datetime import datetime
from sqlmodel import Field, Relationship, SQLModel
from typing import List, Optional, TYPE_CHECKING, Set
from sqlalchemy import JSON
from app.utils.utils import cn_now
from .types import RoleType, Permission, DEFAULT_ROLE_PERMISSIONS

if TYPE_CHECKING:
    from ..user import User


class RoleBase(SQLModel):
    name: str = Field(index=True, max_length=64)
    description: Optional[str] = Field(default=None, max_length=255)
    permissions: List[str] = Field(
        default_factory=list, sa_type=JSON
    )  # Store permissions as JSON

    def has_permission(self, permission: str | Permission) -> bool:
        """检查角色是否具有特定权限"""
        if isinstance(permission, Permission):
            permission = permission.value
        return permission in self.permissions

    def has_any_permission(self, permissions: List[str | Permission]) -> bool:
        """检查角色是否具有任意一个权限"""
        return any(self.has_permission(perm) for perm in permissions)

    def has_all_permissions(self, permissions: List[str | Permission]) -> bool:
        """检查角色是否具有所有权限"""
        return all(self.has_permission(perm) for perm in permissions)


class RoleCreate(RoleBase):
    @property
    def valid_permissions(self) -> Set[str]:
        """获取有效的权限列表"""
        return {perm.value for perm in Permission}

    def validate_permissions(self) -> bool:
        """验证权限列表是否有效"""
        if not self.permissions:
            return True
        return all(perm in self.valid_permissions for perm in self.permissions)


class RoleUpdate(SQLModel):
    name: Optional[str] = Field(default=None, max_length=64)
    description: Optional[str] = Field(default=None, max_length=255)
    permissions: Optional[List[str]] = None

    @property
    def valid_permissions(self) -> Set[str]:
        """获取有效的权限列表"""
        return {perm.value for perm in Permission}

    def validate_permissions(self) -> bool:
        """验证权限列表是否有效"""
        if not self.permissions:
            return True
        return all(perm in self.valid_permissions for perm in self.permissions)


class Role(RoleBase, table=True):
    """角色模型"""

    __tablename__ = "role"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    created_at: datetime = Field(default_factory=cn_now)
    updated_at: datetime = Field(
        default_factory=cn_now, sa_column_kwargs={"onupdate": cn_now}
    )
    users: List["User"] = Relationship(back_populates="role")

    @classmethod
    async def get_by_name(cls, session, name: str | RoleType) -> Optional["Role"]:
        """通过角色名称获取角色"""
        from sqlmodel import select

        if isinstance(name, RoleType):
            name = name.value
        statement = select(cls).where(cls.name == name)
        result = await session.exec(statement)
        return result.first()

    @classmethod
    async def create_default_roles(cls, session) -> None:
        """创建默认角色"""
        for role_type in RoleType:
            role = await cls.get_by_name(session, role_type)
            if not role:
                role = cls(
                    name=role_type.value,
                    description=f"{role_type.value} role",
                    permissions=[
                        perm.value for perm in DEFAULT_ROLE_PERMISSIONS[role_type]
                    ],
                )
                session.add(role)
        await session.commit()

    def add_permission(self, permission: str | Permission) -> None:
        """添加权限"""
        if isinstance(permission, Permission):
            permission = permission.value
        if permission not in self.permissions:
            self.permissions.append(permission)

    def remove_permission(self, permission: str | Permission) -> None:
        """移除权限"""
        if isinstance(permission, Permission):
            permission = permission.value
        if permission in self.permissions:
            self.permissions.remove(permission)

    def set_permissions(self, permissions: List[str | Permission]) -> None:
        """设置权限列表"""
        self.permissions = [
            perm.value if isinstance(perm, Permission) else perm for perm in permissions
        ]


class RoleRead(RoleBase):
    id: uuid.UUID
    created_at: datetime
    updated_at: datetime
    user_count: Optional[int] = 0  # 添加用户数量字段
