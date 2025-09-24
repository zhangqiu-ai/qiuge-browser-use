from typing import Any, List
from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import select, col, func
from sqlmodel.ext.asyncio.session import AsyncSession

from app.api import deps
from app.models import Role, RoleCreate, RoleUpdate, RoleRead, Message, User
from app.models.role.types import (
    Permission,
    RoleType,
    PERMISSION_DESCRIPTIONS,
    DEFAULT_ROLE_PERMISSIONS,
)

router = APIRouter(prefix="/roles", tags=["roles"])


@router.get("/", response_model=List[RoleRead])
async def list_roles(
    *,
    session: AsyncSession = Depends(deps.get_session),
    current_user=Depends(
        deps.get_current_user_with_permissions([Permission.VIEW_ROLES])
    ),
    skip: int = 0,
    limit: int = 100,
) -> Any:
    """
    获取所有角色列表
    """
    # 查询角色及其用户数量
    statement = (
        select(Role, func.count(User.id).label("user_count"))
        .outerjoin(Role.users)
        .group_by(Role.id)
        .offset(skip)
        .limit(limit)
    )
    results = await session.exec(statement)
    roles = []
    for role, user_count in results:
        role_data = RoleRead.model_validate(role)
        role_data.user_count = user_count
        roles.append(role_data)
    return roles


@router.post("/", response_model=RoleRead)
async def create_role(
    *,
    session: AsyncSession = Depends(deps.get_session),
    current_user=Depends(
        deps.get_current_user_with_permissions([Permission.MANAGE_ROLES])
    ),
    role_in: RoleCreate,
) -> Any:
    """
    创建新角色
    """
    # 验证权限列表
    if role_in.permissions and not role_in.validate_permissions():
        raise HTTPException(
            status_code=400,
            detail=f"Invalid permissions in request. Valid permissions are: {', '.join(role_in.valid_permissions)}",
        )

    # 检查角色名是否已存在
    existing_role = await Role.get_by_name(session, role_in.name)
    if existing_role:
        raise HTTPException(
            status_code=400, detail="Role with this name already exists"
        )

    # 如果没有指定权限，根据角色名称分配默认权限
    if not role_in.permissions:
        # 如果角色名与内置角色类型匹配，使用对应的默认权限
        matching_role_type = next(
            (rt for rt in RoleType if rt.value.lower() == role_in.name.lower()), None
        )
        if matching_role_type:
            role_in.permissions = [
                perm.value for perm in DEFAULT_ROLE_PERMISSIONS[matching_role_type]
            ]
        else:
            # 如果不匹配任何内置角色类型，使用普通用户的默认权限
            role_in.permissions = [
                perm.value for perm in DEFAULT_ROLE_PERMISSIONS[RoleType.USER]
            ]

    role = Role(**role_in.model_dump())
    session.add(role)
    await session.commit()
    await session.refresh(role)

    # 同步该角色权限到所有关联用户
    try:
        await Role.propagate_permissions_to_users(session, role.id)
    except Exception:
        # 同步失败不影响角色更新主流程
        pass

    return RoleRead.model_validate(role)


@router.get("/{role_id}", response_model=RoleRead)
async def get_role(
    *,
    session: AsyncSession = Depends(deps.get_session),
    current_user = Depends(deps.get_current_user_with_permissions([Permission.VIEW_ROLES])),
    role_id: str,
) -> Any:
    """
    通过ID获取角色
    """
    role = await session.get(Role, role_id)
    if not role:
        raise HTTPException(status_code=404, detail="Role not found")

    # 获取用户数量
    statement = select(func.count()).select_from(User).where(User.role_id == role_id)
    result = await session.exec(statement)
    user_count = result.first()

    role_data = RoleRead.model_validate(role)
    role_data.user_count = user_count
    return role_data


@router.put("/{role_id}", response_model=RoleRead)
async def update_role(
    *,
    session: AsyncSession = Depends(deps.get_session),
    current_user=Depends(
        deps.get_current_user_with_permissions([Permission.MANAGE_ROLES])
    ),
    role_id: str,
    role_in: RoleUpdate,
) -> Any:
    """
    更新角色
    """
    role = await session.get(Role, role_id)
    if not role:
        raise HTTPException(status_code=404, detail="Role not found")

    # 不允许修改内置角色
    if role.name in [r.value for r in RoleType]:
        raise HTTPException(status_code=400, detail="Cannot modify built-in roles")

    # 验证权限列表
    if role_in.permissions and not role_in.validate_permissions():
        raise HTTPException(
            status_code=400,
            detail=f"Invalid permissions in request. Valid permissions are: {', '.join(role_in.valid_permissions)}",
        )

    # 更新角色属性
    role_data = role_in.model_dump(exclude_unset=True)
    for field, value in role_data.items():
        setattr(role, field, value)

    session.add(role)
    await session.commit()
    await session.refresh(role)

    # 获取用户数量
    statement = select(func.count()).select_from(role.users)
    user_count = await session.exec(statement)

    role_data = RoleRead.model_validate(role)
    role_data.user_count = user_count.first()
    return role_data


@router.delete("/{role_id}", response_model=Message)
async def delete_role(
    *,
    session: AsyncSession = Depends(deps.get_session),
    current_user = Depends(deps.get_current_user_with_permissions([Permission.MANAGE_ROLES])),
    role_id: str
) -> Any:
    """
    删除角色
    """
    role = await session.get(Role, role_id)
    if not role:
        raise HTTPException(status_code=404, detail="Role not found")

    # 不允许删除内置角色
    if role.name in [r.value for r in RoleType]:
        raise HTTPException(status_code=400, detail="Cannot delete built-in roles")

    # 检查是否有用户使用此角色
    statement = select(func.count()).select_from(User).where(User.role_id == role_id)
    result = await session.exec(statement)
    user_count = result.first()
    
    if user_count > 0:
        raise HTTPException(
            status_code=400,
            detail="Cannot delete role with associated users"
        )

    await session.delete(role)
    await session.commit()

    return Message(message="Role deleted successfully")


@router.get("/permissions/list", response_model=List[dict])
async def list_permissions(
    current_user=Depends(
        deps.get_current_user_with_permissions([Permission.VIEW_ROLES])
    ),
) -> Any:
    """
    获取所有可用的权限列表
    """
    permissions = []
    for permission in Permission:
        permissions.append(
            {
                "name": permission.name,
                "value": permission.value,
                "description": PERMISSION_DESCRIPTIONS.get(permission, ""),
            }
        )
    return permissions


@router.post("/{role_id}/users/{user_id}", response_model=Message)
async def assign_role_to_user(
    *,
    session: AsyncSession = Depends(deps.get_session),
    current_user: User = Depends(
        deps.get_current_user_with_permissions([Permission.MANAGE_ROLES])
    ),
    role_id: str,
    user_id: str,
) -> Any:
    """
    将角色分配给用户
    """
    # 检查角色是否存在
    role = await session.get(Role, role_id)
    if not role:
        raise HTTPException(status_code=404, detail="Role not found")

    # 检查用户是否存在
    user = await session.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    # 分配角色给用户
    user.role = role
    user.role_id = role.id
    # 同时更新用户的权限
    user.permissions = role.permissions

    session.add(user)
    await session.commit()

    return Message(message=f"Role {role.name} assigned to user successfully")


@router.delete("/users/{user_id}/role", response_model=Message)
async def remove_user_role(
    *,
    session: AsyncSession = Depends(deps.get_session),
    current_user = Depends(
        deps.get_current_user_with_permissions([Permission.MANAGE_ROLES])
    ),
    user_id: str,
) -> Any:
    """
    移除用户的角色
    """

    # 检查用户是否存在
    user = await session.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    # 移除用户的角色和权限
    user.role = None

    user.role_id = None
    user.permissions = []

    session.add(user)
    await session.commit()

    return Message(message="User role removed successfully")


@router.post("/sync-permissions", response_model=Message)
async def sync_all_user_permissions(
    *,
    session: AsyncSession = Depends(deps.get_session),
    current_user = Depends(
        deps.get_current_user_with_permissions([Permission.MANAGE_ROLES])
    ),
) -> Any:
    """
    同步所有用户的权限（将角色权限同步到用户权限）
    """
    from sqlmodel import select
    
    # 获取所有有角色的用户
    statement = select(User).where(User.role_id.is_not(None))
    result = await session.exec(statement)
    users = result.all()
    
    updated_count = 0
    for user in users:
        if user.role_id:
            role = await session.get(Role, user.role_id)
            if role:
                # 保留用户个人权限，合并角色权限
                user_permissions = set(user.permissions or [])
                role_permissions = set(role.permissions or [])
                all_permissions = list(user_permissions.union(role_permissions))
                
                # 只有当权限发生变化时才更新
                if set(user.permissions or []) != set(all_permissions):
                    user.permissions = all_permissions
                    session.add(user)
                    updated_count += 1
    
    if updated_count > 0:
        await session.commit()
    
    return Message(message=f"Successfully synchronized permissions for {updated_count} users")
