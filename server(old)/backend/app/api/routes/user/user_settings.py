import uuid
from typing import Any, Dict, Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession

from app.api import deps
from app.models import (
    User,
    UserSetting,
    UserSettingCreate,
    UserSettingUpdate,
    UserSettingPublic,
    UserSettingsPublic,
    UserSettingKeys,
    DEFAULT_JOB_TASK_TABLE_COLUMNS,
    Message,
)

router = APIRouter(prefix="/user-settings", tags=["user-settings"])


@router.get("/", response_model=UserSettingsPublic)
async def get_user_settings(
    current_user: User = Depends(deps.get_current_user),
    session: AsyncSession = Depends(deps.get_session),
) -> Any:
    """
    获取当前用户的所有设置
    """
    statement = select(UserSetting).where(UserSetting.user_id == current_user.id)
    result = await session.exec(statement)
    settings = result.all()

    public_settings = [
        UserSettingPublic(
            id=setting.id,
            user_id=setting.user_id,
            setting_key=setting.setting_key,
            setting_value=setting.setting_value,
            description=setting.description,
            created_at=setting.created_at,
            updated_at=setting.updated_at,
        )
        for setting in settings
    ]

    return UserSettingsPublic(data=public_settings, count=len(public_settings))


@router.get("/{setting_key}", response_model=UserSettingPublic)
async def get_user_setting(
    setting_key: str,
    current_user: User = Depends(deps.get_current_user),
    session: AsyncSession = Depends(deps.get_session),
) -> Any:
    """
    获取当前用户的指定设置
    """
    statement = select(UserSetting).where(
        UserSetting.user_id == current_user.id,
        UserSetting.setting_key == setting_key
    )
    result = await session.exec(statement)
    setting = result.first()

    if not setting:
        # 如果设置不存在，返回默认值
        if setting_key == UserSettingKeys.JOB_TASK_TABLE_COLUMNS:
            return UserSettingPublic(
                id=uuid.uuid4(),
                user_id=current_user.id,
                setting_key=setting_key,
                setting_value=DEFAULT_JOB_TASK_TABLE_COLUMNS,
                description="工作任务表格列配置",
                created_at=None,
                updated_at=None,
            )
        else:
            raise HTTPException(
                status_code=404,
                detail=f"Setting '{setting_key}' not found"
            )

    return UserSettingPublic(
        id=setting.id,
        user_id=setting.user_id,
        setting_key=setting.setting_key,
        setting_value=setting.setting_value,
        description=setting.description,
        created_at=setting.created_at,
        updated_at=setting.updated_at,
    )


@router.post("/", response_model=UserSettingPublic)
async def create_user_setting(
    *,
    setting_in: UserSettingCreate,
    current_user: User = Depends(deps.get_current_user),
    session: AsyncSession = Depends(deps.get_session),
) -> Any:
    """
    创建用户设置
    """
    # 检查是否已存在相同的设置键
    statement = select(UserSetting).where(
        UserSetting.user_id == current_user.id,
        UserSetting.setting_key == setting_in.setting_key
    )
    result = await session.exec(statement)
    existing_setting = result.first()

    if existing_setting:
        raise HTTPException(
            status_code=400,
            detail=f"Setting '{setting_in.setting_key}' already exists. Use PUT to update."
        )

    setting = UserSetting(
        user_id=current_user.id,
        setting_key=setting_in.setting_key,
        setting_value=setting_in.setting_value,
        description=setting_in.description,
    )

    session.add(setting)
    await session.commit()
    await session.refresh(setting)

    return UserSettingPublic(
        id=setting.id,
        user_id=setting.user_id,
        setting_key=setting.setting_key,
        setting_value=setting.setting_value,
        description=setting.description,
        created_at=setting.created_at,
        updated_at=setting.updated_at,
    )


@router.put("/{setting_key}", response_model=UserSettingPublic)
async def update_user_setting(
    *,
    setting_key: str,
    setting_in: UserSettingUpdate,
    current_user: User = Depends(deps.get_current_user),
    session: AsyncSession = Depends(deps.get_session),
) -> Any:
    """
    更新用户设置
    """
    statement = select(UserSetting).where(
        UserSetting.user_id == current_user.id,
        UserSetting.setting_key == setting_key
    )
    result = await session.exec(statement)
    setting = result.first()

    if not setting:
        # 如果设置不存在，创建新的设置
        setting = UserSetting(
            user_id=current_user.id,
            setting_key=setting_key,
            setting_value=setting_in.setting_value,
            description=setting_in.description,
        )
        session.add(setting)
    else:
        # 更新现有设置
        if setting_in.setting_value is not None:
            setting.setting_value = setting_in.setting_value
        if setting_in.description is not None:
            setting.description = setting_in.description

    await session.commit()
    await session.refresh(setting)

    return UserSettingPublic(
        id=setting.id,
        user_id=setting.user_id,
        setting_key=setting.setting_key,
        setting_value=setting.setting_value,
        description=setting.description,
        created_at=setting.created_at,
        updated_at=setting.updated_at,
    )


@router.delete("/{setting_key}", response_model=Message)
async def delete_user_setting(
    *,
    setting_key: str,
    current_user: User = Depends(deps.get_current_user),
    session: AsyncSession = Depends(deps.get_session),
) -> Any:
    """
    删除用户设置
    """
    statement = select(UserSetting).where(
        UserSetting.user_id == current_user.id,
        UserSetting.setting_key == setting_key
    )
    result = await session.exec(statement)
    setting = result.first()

    if not setting:
        raise HTTPException(
            status_code=404,
            detail=f"Setting '{setting_key}' not found"
        )

    await session.delete(setting)
    await session.commit()

    return Message(message=f"Setting '{setting_key}' deleted successfully")


@router.get("/job-task-table/columns", response_model=Dict[str, Any])
async def get_job_task_table_columns(
    current_user: User = Depends(deps.get_current_user),
    session: AsyncSession = Depends(deps.get_session),
) -> Any:
    """
    获取工作任务表格列配置
    """
    statement = select(UserSetting).where(
        UserSetting.user_id == current_user.id,
        UserSetting.setting_key == UserSettingKeys.JOB_TASK_TABLE_COLUMNS
    )
    result = await session.exec(statement)
    setting = result.first()

    if not setting:
        return DEFAULT_JOB_TASK_TABLE_COLUMNS

    return setting.setting_value or DEFAULT_JOB_TASK_TABLE_COLUMNS


@router.put("/job-task-table/columns", response_model=Message)
async def update_job_task_table_columns(
    *,
    columns_config: Dict[str, Any],
    current_user: User = Depends(deps.get_current_user),
    session: AsyncSession = Depends(deps.get_session),
) -> Any:
    """
    更新工作任务表格列配置
    """
    statement = select(UserSetting).where(
        UserSetting.user_id == current_user.id,
        UserSetting.setting_key == UserSettingKeys.JOB_TASK_TABLE_COLUMNS
    )
    result = await session.exec(statement)
    setting = result.first()

    if not setting:
        # 创建新的设置
        setting = UserSetting(
            user_id=current_user.id,
            setting_key=UserSettingKeys.JOB_TASK_TABLE_COLUMNS,
            setting_value=columns_config,
            description="工作任务表格列配置",
        )
        session.add(setting)
    else:
        # 更新现有设置
        setting.setting_value = columns_config

    await session.commit()

    return Message(message="Job task table columns configuration updated successfully")
