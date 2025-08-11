import uuid
from typing import Any, Optional, List
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Body
from sqlmodel import col, delete, func, select, Field, SQLModel
from sqlmodel.ext.asyncio.session import AsyncSession
import base64
import re
from io import BytesIO
from PIL import Image
import json

from app import crud
from app.api import deps
from app.core.config import settings
from app.core.security import get_password_hash, verify_password
from app.models import (
    Item,
    Message,
    UpdatePassword,
    User,
    UserCreate,
    UserPublic,
    UserPublicBasic,
    UserRegister,
    UsersPublic,
    UsersPublicBasic,
    UserUpdate,
    Role,
)
from app.models.role.types import RoleType, Permission, DEFAULT_ROLE_PERMISSIONS
from app.utils.utils import (
    generate_new_account_email,
    send_email,
    generate_verification_code,
    generate_email_verification_code,
    generate_verification_token,
    verify_verification_code,
)
from app.my_logger import log

router = APIRouter(prefix="/users", tags=["users"])


@router.get("/public", response_model=UsersPublicBasic)
async def read_users_public(
    session: AsyncSession = Depends(deps.get_session), 
    skip: int = 0, 
    limit: int = 100
) -> Any:
    """
    获取用户公开信息列表。不需要认证，仅返回安全的公开字段。
    """
    count_statement = select(func.count()).select_from(User).where(User.is_active == True)
    count_result = await session.exec(count_statement)
    count = count_result.one()

    statement = select(User).where(User.is_active == True).offset(skip).limit(limit)
    result = await session.exec(statement)
    users = result.all()

    public_users = []
    for user in users:
        public_users.append(UserPublicBasic(
            id=user.id,
            username=user.username,
            nickname=user.nickname,
            has_avatar=user.avatar is not None,
            employee_id=user.employee_id,
        ))

    return UsersPublicBasic(data=public_users, count=count)


@router.get("/public/{user_id}", response_model=UserPublicBasic)
async def read_user_public(
    user_id: uuid.UUID,
    session: AsyncSession = Depends(deps.get_session),
) -> Any:
    """
    获取指定用户的公开信息。不需要认证，仅返回安全的公开字段。
    """
    user = await session.get(User, user_id)
    if not user or not user.is_active:
        raise HTTPException(
            status_code=404,
            detail="User not found",
        )

    return UserPublicBasic(
        id=user.id,
        username=user.username,
        nickname=user.nickname,
        has_avatar=user.avatar is not None,
        employee_id=user.employee_id,
    )


@router.get(
    "/",
    dependencies=[Depends(deps.get_current_active_superuser)],
    response_model=UsersPublic,
)
async def read_users(
    session: AsyncSession = Depends(deps.get_session), skip: int = 0, limit: int = 100
) -> Any:
    """
    Retrieve users.
    """

    count_statement = select(func.count()).select_from(User)
    count_result = await session.exec(count_statement)
    count = count_result.one()

    statement = select(User, Role).join(Role, isouter=True).offset(skip).limit(limit)
    results_result = await session.exec(statement)
    results = results_result.all()

    users = []
    for user, role in results:
        user_dict = user.model_dump()
        user_dict["role_name"] = role.name if role else None
        user_dict["permissions"] = role.permissions if role else []
        users.append(UserPublic(**user_dict))

    return UsersPublic(data=users, count=count)


async def get_or_create_default_role(session: AsyncSession) -> Role:
    """
    Get or create the default user role.
    """
    statement = select(Role).where(col(Role.name) == RoleType.USER)
    result = await session.exec(statement)
    default_role = result.first()

    if not default_role:
        for role_type in RoleType:
            role = Role(
                name=role_type,
                description=f"{role_type.value} role",
                permissions=[
                    perm.value for perm in DEFAULT_ROLE_PERMISSIONS[role_type]
                ],
            )
            session.add(role)

        await session.commit()

        statement = select(Role).where(col(Role.name) == RoleType.USER)
        result = await session.exec(statement)
        default_role = result.first()

    return default_role


async def convert_to_user_public(user: User, session: AsyncSession) -> UserPublic:
    """
    Convert a User model instance to UserPublic response model.
    Handles loading of role data and constructs the response object.
    """
    role = None
    if user.role_id:
        role = await session.get(Role, user.role_id)

    # 合并用户权限和角色权限
    user_permissions = set(user.permissions or [])
    role_permissions = set(role.permissions or []) if role else set()
    all_permissions = list(user_permissions.union(role_permissions))

    return UserPublic(
        id=user.id,
        email=user.email,
        is_active=user.is_active,
        is_superuser=user.is_superuser,
        username=user.username,
        wxid=user.wxid,
        has_avatar=user.avatar is not None,
        nickname=user.nickname,
        role_id=user.role_id,
        role_name=role.name if role else None,
        permissions=all_permissions,
    )


@router.post(
    "/",
    dependencies=[Depends(deps.get_current_active_superuser)],
    response_model=UserPublic,
)
async def create_user(
    *,
    user_in: UserCreate,
    current_user: User = Depends(deps.get_current_active_superuser),
    session: AsyncSession = Depends(deps.get_session),
) -> Any:
    """
    Create new user.
    """
    user = await crud.get_user_by_email(session=session, email=user_in.email)
    if user:
        raise HTTPException(
            status_code=400,
            detail="The user with this username already exists in the system",
        )

    # Get or create default role
    default_role = await get_or_create_default_role(session)

    # Create user with default role
    user = await crud.create_user(session=session, user_create=user_in)
    user.role_id = default_role.id
    # 同步角色权限到用户权限
    user.permissions = list(default_role.permissions or [])
    session.add(user)
    await session.commit()
    await session.refresh(user)

    if settings.emails_enabled and user_in.email:
        email_data = generate_new_account_email(
            email_to=user_in.email, username=user_in.email, password=user_in.password
        )
        await send_email(
            email_to=user_in.email,
            subject=email_data.subject,
            html_content=email_data.html_content,
        )
    return await convert_to_user_public(user, session)


@router.put("/me", response_model=UserPublic)
async def update_user_me(
    *,
    user_in: UserUpdate,
    current_user: User = Depends(deps.get_current_user),
    session: AsyncSession = Depends(deps.get_session),
) -> Any:
    """
    Update own user.
    """
    if user_in.email:
        existing_user = await crud.get_user_by_email(
            session=session, email=user_in.email
        )
        if existing_user and existing_user.id != current_user.id:
            raise HTTPException(
                status_code=409, detail="User with this email already exists"
            )
    user = await crud.update_user(
        session=session, db_user=current_user, user_in=user_in
    )
    return await convert_to_user_public(user, session)


@router.patch("/me/password", response_model=Message)
async def update_password_me(
    *,
    session: AsyncSession = Depends(deps.get_session),
    body: UpdatePassword,
    current_user: User = Depends(deps.get_current_user),
) -> Any:
    """
    Update own password.
    """
    if not verify_password(body.current_password, current_user.hashed_password):
        raise HTTPException(status_code=400, detail="Incorrect password")
    if body.current_password == body.new_password:
        raise HTTPException(
            status_code=400, detail="New password cannot be the same as the current one"
        )
    hashed_password = get_password_hash(body.new_password)
    current_user.hashed_password = hashed_password
    session.add(current_user)
    await session.commit()
    return Message(message="Password updated successfully")


@router.get("/me", response_model=UserPublic)
async def read_user_me(
    current_user: User = Depends(deps.get_current_user),
    session: AsyncSession = Depends(deps.get_session),
) -> Any:
    """
    Get current user.
    """
    return await convert_to_user_public(current_user, session)


@router.delete("/me", response_model=Message)
async def delete_user_me(
    session: AsyncSession = Depends(deps.get_session),
    current_user: User = Depends(deps.get_current_user),
) -> Any:
    """
    Delete own user.
    """
    if current_user.is_superuser:
        raise HTTPException(
            status_code=403, detail="Super users are not allowed to delete themselves"
        )
    statement = delete(Item).where(col(Item.owner_id) == current_user.id)
    await session.exec(statement)  # type: ignore
    await session.delete(current_user)
    await session.commit()
    return Message(message="User deleted successfully")


class EmailVerificationRequest(SQLModel):
    email: str


class EmailVerificationSubmit(SQLModel):
    email: str
    code: str
    verification_token: str


class EmailVerificationResponse(SQLModel):
    message: str
    data: dict[str, Any]


@router.post("/request-verification", response_model=EmailVerificationResponse)
async def request_email_verification(
    *,
    session: AsyncSession = Depends(deps.get_session),
    email_req: EmailVerificationRequest,
) -> Any:
    """
    Request email verification code.
    """
    # Check if email already exists
    user = await crud.get_user_by_email(session=session, email=email_req.email)
    if user:
        raise HTTPException(
            status_code=400,
            detail="The user with this email already exists in the system",
        )

    # Generate verification code
    code = generate_verification_code()
    log.info(f"Verification code: {code}")
    verification_token = generate_verification_token(email_req.email, code)

    # Generate and send verification email
    email_data = generate_email_verification_code(
        email_to=email_req.email, code=code, action_type="Email Verification"
    )
    await send_email(
        email_to=email_req.email,
        subject=email_data.subject,
        html_content=email_data.html_content,
    )

    return EmailVerificationResponse(
        message="Verification code sent successfully",
        data={"verification_token": verification_token},
    )


@router.post("/verify-email", response_model=Message)
async def verify_email(
    *,
    verification: EmailVerificationSubmit,
) -> Any:
    """
    Verify email verification code.
    """
    email = verify_verification_code(verification.verification_token, verification.code)
    if not email or email != verification.email:
        raise HTTPException(
            status_code=400,
            detail="Invalid verification code or token expired",
        )
    return Message(message="Email verified successfully")


@router.post("/signup", response_model=UserPublic)
async def register_user(
    *,
    session: AsyncSession = Depends(deps.get_session),
    user_in: UserRegister,
    verification: EmailVerificationSubmit = Body(...),
) -> Any:
    """
    Create new user with email verification.
    """
    # Verify email code first
    email = verify_verification_code(verification.verification_token, verification.code)
    if not email or email != user_in.email:
        raise HTTPException(
            status_code=400,
            detail="Invalid verification code or token expired",
        )

    # Check if user already exists
    user = await crud.get_user_by_email(session=session, email=user_in.email)
    if user:
        raise HTTPException(
            status_code=400,
            detail="The user with this email already exists in the system",
        )

    # Get or create default role
    default_role = await get_or_create_default_role(session)

    # Create user with default role
    user_create = UserCreate.model_validate(user_in)
    user = await crud.create_user(session=session, user_create=user_create)
    user.role_id = default_role.id
    user.nickname = user_in.username
    # 同步角色权限到用户权限
    user.permissions = list(default_role.permissions or [])
    session.add(user)
    await session.commit()
    await session.refresh(user)

    return await convert_to_user_public(user, session)


@router.get("/{user_id}", response_model=UserPublic)
async def read_user_by_id(
    user_id: uuid.UUID,
    current_user: User = Depends(deps.get_current_user),
    session: AsyncSession = Depends(deps.get_session),
) -> Any:
    """
    Get a specific user by id.
    """
    user = await session.get(User, user_id)
    if not user:
        raise HTTPException(
            status_code=404,
            detail="The user with this username does not exist in the system",
        )
    if user.id != current_user.id and not current_user.is_superuser:
        raise HTTPException(
            status_code=403,
            detail="The user doesn't have enough privileges",
        )

    return await convert_to_user_public(user, session)


@router.patch(
    "/{user_id}",
    dependencies=[Depends(deps.get_current_active_superuser)],
    response_model=UserPublic,
)
async def update_user(
    *,
    session: AsyncSession = Depends(deps.get_session),
    user_id: uuid.UUID,
    user_in: UserUpdate,
) -> Any:
    """
    Update a user.
    """
    db_user = await session.get(User, user_id)
    if not db_user:
        raise HTTPException(
            status_code=404,
            detail="The user with this id does not exist in the system",
        )
    if user_in.email:
        existing_user = await crud.get_user_by_email(
            session=session, email=user_in.email
        )
        if existing_user and existing_user.id != user_id:
            raise HTTPException(
                status_code=409, detail="User with this email already exists"
            )

    db_user = await crud.update_user(session=session, db_user=db_user, user_in=user_in)
    return await convert_to_user_public(db_user, session)


@router.delete("/{user_id}", dependencies=[Depends(deps.get_current_active_superuser)])
async def delete_user(
    *,
    session: AsyncSession = Depends(deps.get_session),
    user_id: uuid.UUID,
    current_user: User = Depends(deps.get_current_active_superuser),
) -> Message:
    """
    Delete a user.
    """
    user = await session.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if user == current_user:
        raise HTTPException(
            status_code=403, detail="Super users are not allowed to delete themselves"
        )
    statement = delete(Item).where(col(Item.owner_id) == user_id)
    await session.exec(statement)  # type: ignore
    await session.delete(user)
    await session.commit()
    return Message(message="User deleted successfully")


@router.post("/open", response_model=UserPublic)
async def create_user_open(
    *, user_in: UserCreate, session: AsyncSession = Depends(deps.get_session)
) -> Any:
    """
    Create new user without the need to be logged in.
    """
    user = await crud.get_user_by_email(session=session, email=user_in.email)
    if user:
        raise HTTPException(
            status_code=400,
            detail="The user with this username already exists in the system",
        )

    # Get or create default role
    default_role = await get_or_create_default_role(session)

    # Create user with default role
    user = await crud.create_user(session=session, user_create=user_in)
    user.role_id = default_role.id
    # 同步角色权限到用户权限
    user.permissions = list(default_role.permissions or [])
    session.add(user)
    await session.commit()
    await session.refresh(user)

    return await convert_to_user_public(user, session)


@router.get("/{user_id}", response_model=UserPublic)
async def read_user_by_id(
    user_id: str,
    current_user: deps.CurrentUser,
    session: AsyncSession = Depends(deps.get_session),
) -> Any:
    """
    Get a specific user by id.
    """
    user = await session.get(user_id)
    if not user:
        raise HTTPException(
            status_code=404,
            detail="The user with this username does not exist in the system",
        )
    if user.id != current_user.id and not current_user.is_superuser:
        raise HTTPException(
            status_code=400, detail="The user doesn't have enough privileges"
        )
    return user


class AvatarUpdate(SQLModel):
    base64_image: Optional[str] = Field(
        default=None, description="Base64 encoded image data"
    )


@router.post("/me/avatar", response_model=Message)
async def upload_avatar(
    *,
    file: Optional[UploadFile] = File(default=None),
    avatar_data: Optional[UploadFile] = File(default=None),
    current_user: User = Depends(deps.get_current_user),
    session: AsyncSession = Depends(deps.get_session),
) -> Any:
    """
    Upload user avatar image. Supports both file upload and base64 encoded image.
    """
    contents = None

    if file:
        # Handle file upload
        if not file.content_type.startswith("image/"):
            raise HTTPException(status_code=400, detail="File must be an image")
        contents = await file.read()
    elif avatar_data:
        # Handle JSON data with base64 image
        try:
            json_data = await avatar_data.read()
            data = json.loads(json_data)

            if not isinstance(data, dict) or "base64_image" not in data:
                raise HTTPException(
                    status_code=400, detail="Invalid avatar data format"
                )

            # Extract the actual base64 string if it includes data URI scheme
            base64_str = data["base64_image"]
            if "base64," in base64_str:
                base64_str = base64_str.split("base64,")[1]

            # Decode base64 to binary
            contents = base64.b64decode(base64_str)

            # Validate that it's actually an image
            try:
                img = Image.open(BytesIO(contents))
                img.verify()  # Verify it's a valid image
            except Exception:
                raise HTTPException(status_code=400, detail="Invalid image format")

        except json.JSONDecodeError:
            raise HTTPException(status_code=400, detail="Invalid JSON data")
        except Exception as e:
            log.error(f"Error processing base64 image: {str(e)}")
            raise HTTPException(status_code=400, detail="Invalid base64 image data")
    else:
        raise HTTPException(
            status_code=400, detail="Either file or avatar_data must be provided"
        )

    if not contents:
        raise HTTPException(status_code=400, detail="No image data provided")

    # Update user avatar
    current_user.avatar = contents
    session.add(current_user)
    await session.commit()

    return Message(message="Avatar uploaded successfully")


@router.get("/me/avatar")
async def get_avatar(
    current_user: User = Depends(deps.get_current_user),
) -> Any:
    """
    Get user avatar image.
    """
    if not current_user.avatar:
        raise HTTPException(status_code=404, detail="Avatar not found")

    from fastapi.responses import Response

    return Response(content=current_user.avatar, media_type="image/*")


@router.get("/{user_id}/avatar")
async def get_user_avatar(
    user_id: uuid.UUID,
    session: AsyncSession = Depends(deps.get_session),
) -> Any:
    """
    Get user avatar image by user ID. This is a public endpoint.
    """
    user = await session.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    if not user.avatar:
        raise HTTPException(status_code=404, detail="Avatar not found")

    from fastapi.responses import Response

    return Response(content=user.avatar, media_type="image/*")


class ResetPasswordRequest(SQLModel):
    email: str


class ResetPasswordSubmit(SQLModel):
    email: str
    code: str
    verification_token: str
    new_password: str


@router.post("/password-recovery-email-code", response_model=EmailVerificationResponse)
async def request_password_reset(
    *,
    session: AsyncSession = Depends(deps.get_session),
    reset_req: ResetPasswordRequest,
) -> Any:
    """
    Request password reset verification code.
    """
    # Check if user exists
    user = await crud.get_user_by_email(session=session, email=reset_req.email)
    if not user:
        raise HTTPException(
            status_code=404,
            detail="User with this email does not exist in the system",
        )

    # Generate verification code
    code = generate_verification_code()
    verification_token = generate_verification_token(reset_req.email, code)

    # Generate and send verification email
    email_data = generate_email_verification_code(
        email_to=reset_req.email, code=code, action_type="Password Reset"
    )
    await send_email(
        email_to=reset_req.email,
        subject=email_data.subject,
        html_content=email_data.html_content,
    )

    return EmailVerificationResponse(
        message="Password reset code sent successfully",
        data={"verification_token": verification_token},
    )


@router.post("/reset-password", response_model=Message)
async def reset_password(
    *,
    session: AsyncSession = Depends(deps.get_session),
    reset_data: ResetPasswordSubmit,
) -> Any:
    """
    Reset password using verification code.
    """
    # Verify email code first
    email = verify_verification_code(reset_data.verification_token, reset_data.code)
    if not email or email != reset_data.email:
        raise HTTPException(
            status_code=400,
            detail="Invalid verification code or token expired",
        )

    # Get user and update password
    user = await crud.get_user_by_email(session=session, email=reset_data.email)
    if not user:
        raise HTTPException(
            status_code=404,
            detail="User not found",
        )

    # Update password
    hashed_password = get_password_hash(reset_data.new_password)
    user.hashed_password = hashed_password
    session.add(user)
    await session.commit()

    return Message(message="Password reset successfully")
