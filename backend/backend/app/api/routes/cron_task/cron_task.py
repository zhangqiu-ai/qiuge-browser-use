from app.models.role.types import Permission
from fastapi import APIRouter, Depends, HTTPException, status
from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession
from uuid import UUID

from app.api import deps
from app.models import User
from app.models.cron_task import (
    CronTask,
    CronTaskCreate,
    CronTaskUpdate,
    CronTaskPublic,
    CronTasksPublic,
    CronTaskResponse,
    CronTasksResponse,
)
from app.core.cron_task import scheduler
from app.core.cron_task.cron_task_config import cron_task_config
from app.utils.permissions import require_permissions

router = APIRouter(prefix="/cron", tags=["cron"])


@router.post("/tasks/", response_model=CronTaskPublic)
async def create_task(
    *,
    session: AsyncSession = Depends(deps.get_session),
    task_in: CronTaskCreate,
    current_user: User = Depends(deps.get_current_user),
) -> CronTaskPublic:
    """
    创建新的调度任务
    """
    required_permissions = {Permission.MANAGE_TASKS, Permission.EXECUTE_TASKS}
    
    # 使用通用权限检查函数
    await require_permissions(
        session, 
        current_user, 
        required_permissions,
        error_message="Not enough permissions to create tasks"
    )

    task = CronTask(**task_in.model_dump(), owner_id=current_user.id)
    session.add(task)
    await session.commit()
    await session.refresh(task)

    # 如果任务状态为running，则添加到调度器
    if task.status == "running":
        await scheduler._add_job(task)

    return task


@router.get("/tasks/", response_model=CronTasksPublic)
async def read_tasks(
    *,
    session: AsyncSession = Depends(deps.get_session),
    current_user: User = Depends(deps.get_current_user),
    skip: int = 0,
    limit: int = 100,
) -> CronTasksPublic:
    """
    获取当前用户的所有调度任务
    """
    # 检查查看任务的权限
    await require_permissions(
        session,
        current_user,
        {Permission.VIEW_TASKS},
        error_message="Not enough permissions to view tasks"
    )
    
    query = (
        select(CronTask)
        .where(CronTask.owner_id == current_user.id)
        .offset(skip)
        .limit(limit)
    )

    result = await session.exec(query)
    tasks = result.all()

    # 获取总数
    count_query = select(CronTask).where(CronTask.owner_id == current_user.id)
    count_result = await session.exec(count_query)
    total_count = len(count_result.all())

    return CronTasksPublic(data=tasks, count=total_count)


@router.get("/tasks/{task_id}", response_model=CronTaskPublic)
async def read_task(
    *,
    session: AsyncSession = Depends(deps.get_session),
    task_id: UUID,
    current_user: User = Depends(deps.get_current_user),
) -> CronTaskPublic:
    """
    获取特定调度任务
    """
    # 检查查看任务的权限
    await require_permissions(
        session,
        current_user,
        {Permission.VIEW_TASKS},
        error_message="Not enough permissions to view tasks"
    )
    
    task = await session.get(CronTask, task_id)
    if not task:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Task not found"
        )
    if task.owner_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Not enough permissions"
        )
    return task


@router.patch("/tasks/{task_id}", response_model=CronTaskPublic)
async def update_task(
    *,
    session: AsyncSession = Depends(deps.get_session),
    task_id: UUID,
    task_in: CronTaskUpdate,
    current_user: User = Depends(deps.get_current_user),
) -> CronTaskPublic:
    """
    更新调度任务。

    - 只更新提供的字段
    - 如果状态改变为running，添加到调度器
    - 如果状态改变为其他状态，从调度器中移除
    """
    # 检查管理任务的权限
    await require_permissions(
        session,
        current_user,
        {Permission.MANAGE_TASKS},
        error_message="Not enough permissions to update tasks"
    )
    
    task = await session.get(CronTask, task_id)
    if not task:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Task not found"
        )
    if task.owner_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Not enough permissions"
        )

    # 只更新提供的非空字段
    update_data = task_in.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(task, field, value)

    await session.commit()
    await session.refresh(task)

    # 根据任务状态更新调度器
    if task.status == "running":
        await scheduler._add_job(task)
    else:
        scheduler.remove_job(str(task_id))

    return task


@router.delete("/tasks/{task_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_task(
    *,
    session: AsyncSession = Depends(deps.get_session),
    task_id: UUID,
    current_user: User = Depends(deps.get_current_user),
) -> None:
    """
    删除调度任务
    """
    # 检查管理任务的权限
    await require_permissions(
        session,
        current_user,
        {Permission.MANAGE_TASKS},
        error_message="Not enough permissions to delete tasks"
    )
    
    task = await session.get(CronTask, task_id)
    if not task:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Task not found"
        )
    if task.owner_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Not enough permissions"
        )

    # 从调度器中移除任务
    scheduler.remove_job(str(task_id))

    # 从数据库中删除任务
    await session.delete(task)
    await session.commit()


@router.post("/tasks/{task_id}/start", response_model=CronTaskPublic)
async def start_task(
    *,
    session: AsyncSession = Depends(deps.get_session),
    task_id: UUID,
    current_user: User = Depends(deps.get_current_user),
) -> CronTaskPublic:
    """
    启动调度任务
    """
    # 检查执行任务的权限
    await require_permissions(
        session,
        current_user,
        {Permission.EXECUTE_TASKS},
        error_message="Not enough permissions to start tasks"
    )
    
    task = await session.get(CronTask, task_id)
    if not task:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Task not found"
        )
    if task.owner_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Not enough permissions"
        )

    task.status = "running"
    await session.commit()
    await session.refresh(task)

    # 添加到调度器
    await scheduler._add_job(task)

    return task


@router.post("/tasks/{task_id}/stop", response_model=CronTaskPublic)
async def stop_task(
    *,
    session: AsyncSession = Depends(deps.get_session),
    task_id: UUID,
    current_user: User = Depends(deps.get_current_user),
) -> CronTaskPublic:
    """
    停止调度任务
    """
    # 检查执行任务的权限
    await require_permissions(
        session,
        current_user,
        {Permission.EXECUTE_TASKS},
        error_message="Not enough permissions to stop tasks"
    )
    
    task = await session.get(CronTask, task_id)
    if not task:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Task not found"
        )
    if task.owner_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Not enough permissions"
        )

    task.status = "paused"
    await session.commit()
    await session.refresh(task)

    # 从调度器中移除任务
    scheduler.remove_job(str(task_id))

    return task


@router.get("/tasks/configs/", response_model=CronTasksResponse)
async def list_strategies(
    *,
    session: AsyncSession = Depends(deps.get_session),
    current_user: User = Depends(deps.get_current_user),
) -> CronTasksResponse:
    """
    获取所有可用的配置

    返回:
    - 所有配置的配置信息，包括ID、描述和是否启用
    """
    # 检查查看任务的权限
    await require_permissions(
        session,
        current_user,
        {Permission.VIEW_TASKS},
        error_message="Not enough permissions to view task configurations"
    )
    
    configs = cron_task_config.get_all_configs()
    cron_task_configs = [
        CronTaskResponse(
            id=config.id,
            name=config.name,
            description=config.description,
            enabled=config.enabled,
        )
        for config in configs.values()
    ]
    return CronTasksResponse(data=cron_task_configs, count=len(cron_task_configs))
