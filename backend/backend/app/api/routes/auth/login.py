from datetime import timedelta
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Response
from fastapi.security import OAuth2PasswordRequestForm
from sqlmodel.ext.asyncio.session import AsyncSession


from app import crud
from app.api import deps
from app.api.deps import CurrentUser
from app.core import security
from app.core.config import settings
from app.models import Token, UserPublic


router = APIRouter(tags=["login"])


@router.post("/login/access-token", response_model=Token)
async def login_access_token(
    form_data: OAuth2PasswordRequestForm = Depends(),
    session: AsyncSession = Depends(deps.get_session),
) -> Token:
    """
    OAuth2 compatible token login, get an access token for future requests
    """
    user = await crud.authenticate(
        session=session, email=form_data.username, password=form_data.password
    )
    if not user:
        raise HTTPException(status_code=400, detail="Incorrect email or password")
    elif not user.is_active:
        raise HTTPException(status_code=400, detail="Inactive user")
    access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    return Token(
        access_token=security.create_access_token(
            user.id, expires_delta=access_token_expires
        ),
        user_id=user.id,
    )


@router.post("/login/test-token", response_model=UserPublic)
async def test_token(current_user: CurrentUser) -> Any:
    """
    Test access token
    """
    return current_user


@router.post("/logout")
async def logout(response: Response, current_user: CurrentUser) -> dict:
    """
    用户退出登录

    由于使用的是JWT令牌，服务端无法直接使令牌失效
    此API主要用于通知客户端应删除本地存储的令牌
    """
    # 可以添加一些额外的安全措施，例如将当前令牌添加到黑名单中
    # 这需要额外的Redis或数据库支持，本例中简化处理

    # 设置一个空的cookie来帮助清除客户端可能存在的cookie
    response.delete_cookie(key="access_token")

    return {"status": "success", "message": "Successfully logged out"}
