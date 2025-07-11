from typing import List, Set, Union
from sqlmodel.ext.asyncio.session import AsyncSession
from sqlmodel import select
from fastapi import HTTPException, status

from app.models import User
from app.models.role.role import Role
from app.models.role.types import Permission


async def check_user_permissions(
    session: AsyncSession,
    current_user: User,
    required_permissions: Union[List[Permission], Set[Permission]]
) -> bool:
    """
    检查用户是否拥有所需权限（直接权限或通过角色继承的权限）
    
    参数:
        session: 数据库会话
        current_user: 当前用户
        required_permissions: 所需的权限列表或集合
        
    返回:
        bool: 如果用户有权限返回True，否则返回False
    """
    # 如果用户是超级管理员，直接授权
    if current_user.is_superuser:
        return True
        
    # 获取用户直接权限
    user_permissions = set(current_user.permissions or [])
    
    # 获取用户角色权限
    role_permissions = set()
    if current_user.role_id:
        # 显式加载角色
        role_query = select(Role).where(Role.id == current_user.role_id)
        role_result = await session.exec(role_query)
        role = role_result.first()
        
        if role:
            role_permissions = set(role.permissions or [])
    
    # 合并用户的所有权限（直接权限和角色权限）
    all_permissions = user_permissions | role_permissions
    
    # 检查是否有所需权限（至少有一个）
    required_perm_values = {
        perm.value if isinstance(perm, Permission) else perm
        for perm in required_permissions
    }
    
    return bool(all_permissions & required_perm_values)


async def require_permissions(
    session: AsyncSession,
    current_user: User,
    required_permissions: Union[List[Permission], Set[Permission]],
    error_message: str = "Not enough permissions"
) -> None:
    """
    验证用户是否拥有所需权限，如果没有则抛出异常
    
    参数:
        session: 数据库会话
        current_user: 当前用户
        required_permissions: 所需的权限列表或集合
        error_message: 错误信息
        
    抛出:
        HTTPException: 当用户没有所需权限时
    """
    has_permission = await check_user_permissions(
        session, current_user, required_permissions
    )
    
    if not has_permission:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=error_message
        ) 