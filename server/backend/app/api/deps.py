from collections.abc import AsyncGenerator
from typing import Annotated, List, Optional

import jwt
from fastapi import Depends, HTTPException, status, Request
from fastapi.security import OAuth2PasswordBearer, HTTPBearer
from jwt.exceptions import InvalidTokenError
from pydantic import ValidationError
from sqlmodel.ext.asyncio.session import AsyncSession

from app.core import security
from app.core.config import settings
from app.db.session import async_session_maker
from app.models import TokenPayload, User
from app.models.role.types import Permission

reusable_oauth2 = OAuth2PasswordBearer(
    tokenUrl=f"{settings.API_V1_STR}/login/access-token"
)

# 可选的Bearer认证（不强制要求token）
optional_oauth2 = OAuth2PasswordBearer(
    tokenUrl=f"{settings.API_V1_STR}/login/access-token", 
    auto_error=False
)

async def get_session() -> AsyncGenerator[AsyncSession, None]:
    async with async_session_maker() as session:
        yield session

AsyncSessionDep = Annotated[AsyncSession, Depends(get_session)]
TokenDep = Annotated[str, Depends(reusable_oauth2)]

async def get_current_user(
    session: AsyncSessionDep,
    token: TokenDep
) -> User:
    try:
        payload = jwt.decode(
            token, settings.SECRET_KEY, algorithms=[security.ALGORITHM]
        )
        token_data = TokenPayload(**payload)
    except (InvalidTokenError, ValidationError):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Could not validate credentials",
        )
    user = await session.get(User, token_data.sub)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if not user.is_active:
        raise HTTPException(status_code=400, detail="Inactive user")
    return user

CurrentUser = Annotated[User, Depends(get_current_user)]

async def get_current_user_optional(
    session: AsyncSessionDep,
    token: Annotated[Optional[str], Depends(optional_oauth2)]
) -> Optional[User]:
    """获取当前用户（可选，不强制要求认证）"""
    if not token:
        return None
    
    try:
        payload = jwt.decode(
            token, settings.SECRET_KEY, algorithms=[security.ALGORITHM]
        )
        token_data = TokenPayload(**payload)
    except (InvalidTokenError, ValidationError):
        return None
    
    user = await session.get(User, token_data.sub)
    if not user or not user.is_active:
        return None
    
    return user

async def get_current_active_user(
    current_user: CurrentUser,
) -> User:
    """
    获取当前活跃用户的依赖函数
    """
    if not current_user.is_active:
        raise HTTPException(status_code=400, detail="Inactive user")
    return current_user

async def get_current_active_superuser(
    current_user: CurrentUser,
) -> User:
    """
    获取当前超级用户的依赖函数
    """
    if not current_user.is_superuser:
        raise HTTPException(
            status_code=403, detail="The user doesn't have enough privileges"
        )
    return current_user

def get_current_user_with_permissions(required_permissions: List[Permission]):
    """
    获取当前用户并验证是否具有指定权限的依赖函数
    Args:
        required_permissions: 需要验证的权限列表
    Returns:
        User: 当前用户对象
    Raises:
        HTTPException: 当用户没有所需权限时抛出403错误
    """
    async def _get_user_with_permissions(
        current_user: CurrentUser
    ) -> User:
        if current_user.is_superuser:
            return current_user
            
        user_permissions = set(current_user.permissions or [])
        missing_permissions = [perm for perm in required_permissions if perm.value not in user_permissions]
        
        if missing_permissions:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"User lacks required permissions: {', '.join([perm.value for perm in missing_permissions])}",
            )
        return current_user
        
    return _get_user_with_permissions
