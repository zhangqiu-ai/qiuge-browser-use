from typing import Optional
from uuid import UUID
import json

from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlmodel import select

from app.api.deps import AsyncSessionDep, get_current_user_with_permissions
from app.models.role.types import Permission
from app.models.job_task.job_task import (
    JobTask,
    JobTaskCreate,
    JobTaskUpdate,
    JobTaskPublic,
    JobTasksPublic,
    JobTaskStatus,
    ProductUpdateStatus,
    DrawingUploadStatus,
    JobTaskPriority,
)
from app.models.job_task.job_task_log import JobTaskLog, JobTaskLogCreate
from app.models.job_task.job_task_user_state import JobTaskUserState
from app.utils.utils import cn_now
from app.core.redis.redis import get_redis


router = APIRouter(prefix="/job-tasks", tags=["job-tasks"])


@router.get("/statuses", response_model=dict)
def get_job_task_statuses():
    return {k: v for k, v in vars(JobTaskStatus).items() if not k.startswith("_")}


@router.get("/product-update-statuses", response_model=dict)
def get_product_update_statuses():
    return {k: v for k, v in vars(ProductUpdateStatus).items() if not k.startswith("_")}


@router.get("/drawing-upload-statuses", response_model=dict)
def get_drawing_upload_statuses():
    return {k: v for k, v in vars(DrawingUploadStatus).items() if not k.startswith("_")}


@router.get("/priorities", response_model=dict)
def get_job_task_priorities():
    return {k: v for k, v in vars(JobTaskPriority).items() if not k.startswith("_")}


@router.post("", response_model=JobTaskPublic)
async def create_job_task(
    *,
    session: AsyncSessionDep,
    task_in: JobTaskCreate,
    request: Request,
    current_user=Depends(
        get_current_user_with_permissions([Permission.JOB_TASK_CREATE])
    ),
):
    try:
        task_data = task_in.dict()
        task = JobTask(**task_data)
        task.status = JobTaskStatus.PENDING
        task.created_by_id = current_user.id

        session.add(task)
        await session.commit()
        await session.refresh(task)

        # log entry
        session.add(
            JobTaskLog(
                task_id=task.id,
                actor_id=current_user.id,
                action="create",
                message=f"任务创建，指派给 {str(task.assigned_to_id)}",
            )
        )
        await session.commit()

        # unread state for assignee
        if task.assigned_to_id:
            state = JobTaskUserState(
                task_id=task.id,
                user_id=task.assigned_to_id,
                is_unread=True,
                last_notified_at=cn_now(),
            )
            session.add(state)
            await session.commit()

        # publish to assignee via Redis channel (fire-and-forget)
        try:
            if task.assigned_to_id:
                redis = await get_redis(request)
                await redis.publish(
                    f"job_tasks:user:{task.assigned_to_id}",
                    json.dumps({
                        "type": "job_task_assigned",
                        "task_id": str(task.id),
                        "title": task.title,
                        "priority": task.priority,
                    }),
                )
        except Exception:
            # do not fail the request because of push errors
            pass

        return task
    except Exception as e:
        await session.rollback()
        print(f"❌ Backend error: {e}")
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))


@router.get("", response_model=JobTasksPublic)
async def list_job_tasks(
    *,
    session: AsyncSessionDep,
    skip: int = 0,
    limit: int = 100,
    mold_id: Optional[UUID] = None,
    product_id: Optional[UUID] = None,
    assigned_to_id: Optional[UUID] = None,
    handover_user_id: Optional[UUID] = None,
    status: Optional[str] = None,
    current_user=Depends(
        get_current_user_with_permissions([Permission.JOB_TASK_READ])
    ),
):
    query = select(JobTask)

    if mold_id:
        query = query.where(JobTask.mold_id == mold_id)
    if product_id:
        query = query.where(JobTask.product_id == product_id)
    if assigned_to_id:
        query = query.where(JobTask.assigned_to_id == assigned_to_id)
    if handover_user_id:
        query = query.where(JobTask.handover_user_id == handover_user_id)
    if status:
        query = query.where(JobTask.status == status)

    result_all = await session.exec(query)
    total = len(result_all.all())

    result = await session.exec(query.offset(skip).limit(limit))
    items = result.all()
    return JobTasksPublic(data=items, count=total)


@router.get("/{task_id}", response_model=JobTaskPublic)
async def get_job_task(
    task_id: UUID,
    session: AsyncSessionDep,
    current_user=Depends(
        get_current_user_with_permissions([Permission.JOB_TASK_READ])
    ),
):
    task = await session.get(JobTask, task_id)
    if not task:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Task not found"
        )
    return task


@router.put("/{task_id}", response_model=JobTaskPublic)
async def update_job_task(
    *,
    task_id: UUID,
    session: AsyncSessionDep,
    task_in: JobTaskUpdate,
    current_user=Depends(
        get_current_user_with_permissions([Permission.JOB_TASK_UPDATE])
    ),
):
    task = await session.get(JobTask, task_id)
    if not task:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Task not found"
        )

    try:
        update_data = task_in.dict(exclude_unset=True)
        for field, value in update_data.items():
            setattr(task, field, value)
        task.updated_at = cn_now()
        session.add(task)
        await session.commit()
        await session.refresh(task)
        return task
    except Exception as e:
        await session.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))


@router.post("/{task_id}/accept", response_model=JobTaskPublic)
async def accept_job_task(
    *,
    task_id: UUID,
    session: AsyncSessionDep,
    request: Request,
    current_user=Depends(
        get_current_user_with_permissions([Permission.JOB_TASK_UPDATE])
    ),
):
    task = await session.get(JobTask, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    if task.assigned_to_id != current_user.id:
        raise HTTPException(status_code=403, detail="Only assignee can accept the task")

    task.status = JobTaskStatus.IN_PROGRESS
    task.accepted_at = cn_now()
    task.updated_at = cn_now()
    session.add(task)
    session.add(JobTaskLog(task_id=task.id, actor_id=current_user.id, action="accept", message="已接收任务"))
    await session.commit()
    await session.refresh(task)

    # push to creator
    if task.created_by_id:
        redis = await get_redis(request)
        await redis.publish(
            f"job_tasks:user:{task.created_by_id}",
            json.dumps({"type": "job_task_accepted", "task_id": str(task.id), "by": str(current_user.id)}),
        )
    return task


@router.post("/{task_id}/complete", response_model=JobTaskPublic)
async def complete_job_task(
    *,
    task_id: UUID,
    session: AsyncSessionDep,
    request: Request,
    current_user=Depends(
        get_current_user_with_permissions([Permission.JOB_TASK_UPDATE])
    ),
):
    task = await session.get(JobTask, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    if task.assigned_to_id != current_user.id:
        raise HTTPException(status_code=403, detail="Only assignee can complete the task")

    task.status = JobTaskStatus.COMPLETED
    task.actual_completion_at = cn_now()
    task.updated_at = cn_now()
    session.add(task)
    session.add(JobTaskLog(task_id=task.id, actor_id=current_user.id, action="complete", message="标记完成"))
    await session.commit()
    await session.refresh(task)

    if task.created_by_id:
        redis = await get_redis(request)
        await redis.publish(
            f"job_tasks:user:{task.created_by_id}",
            json.dumps({"type": "job_task_completed", "task_id": str(task.id), "by": str(current_user.id)}),
        )
    return task


@router.post("/{task_id}/archive", response_model=JobTaskPublic)
async def archive_job_task(
    *,
    task_id: UUID,
    session: AsyncSessionDep,
    current_user=Depends(
        get_current_user_with_permissions([Permission.JOB_TASK_UPDATE])
    ),
):
    task = await session.get(JobTask, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    if task.created_by_id != current_user.id:
        raise HTTPException(status_code=403, detail="Only creator can archive the task")

    task.status = JobTaskStatus.ARCHIVED
    task.updated_at = cn_now()
    session.add(task)
    session.add(JobTaskLog(task_id=task.id, actor_id=current_user.id, action="archive", message="已归档"))
    await session.commit()
    await session.refresh(task)
    return task


@router.get("/{task_id}/logs", response_model=list[JobTaskLog])
async def get_task_logs(
    *, task_id: UUID, session: AsyncSessionDep, current_user=Depends(get_current_user_with_permissions([Permission.JOB_TASK_READ]))
):
    result = await session.exec(select(JobTaskLog).where(JobTaskLog.task_id == task_id).order_by(JobTaskLog.created_at))
    return result.all()


@router.post("/{task_id}/logs", response_model=JobTaskLog)
async def add_task_log(
    *, task_id: UUID, session: AsyncSessionDep, log_in: JobTaskLogCreate, current_user=Depends(get_current_user_with_permissions([Permission.JOB_TASK_UPDATE]))
):
    log_entry = JobTaskLog(task_id=task_id, actor_id=current_user.id, action=log_in.action, message=log_in.message, meta=log_in.meta)
    session.add(log_entry)
    await session.commit()
    await session.refresh(log_entry)
    return log_entry


@router.get("/me/unread", response_model=list[JobTaskPublic])
async def list_unread_tasks(
    *, session: AsyncSessionDep, current_user=Depends(get_current_user_with_permissions([Permission.JOB_TASK_READ]))
):
    state_result = await session.exec(select(JobTaskUserState).where(JobTaskUserState.user_id == current_user.id, JobTaskUserState.is_unread == True))
    states = state_result.all()
    if not states:
        return []
    task_ids = [s.task_id for s in states]
    result = await session.exec(select(JobTask).where(JobTask.id.in_(task_ids)))
    return result.all()


@router.post("/{task_id}/mark-read")
async def mark_task_read(
    *, task_id: UUID, session: AsyncSessionDep, current_user=Depends(get_current_user_with_permissions([Permission.JOB_TASK_READ]))
):
    state_result = await session.exec(select(JobTaskUserState).where(JobTaskUserState.user_id == current_user.id, JobTaskUserState.task_id == task_id))
    state = state_result.first()
    if not state:
        return {"message": "no state"}
    state.is_unread = False
    state.updated_at = cn_now()
    session.add(state)
    await session.commit()
    return {"message": "ok"}
@router.delete("/{task_id}")
async def delete_job_task(
    task_id: UUID,
    session: AsyncSessionDep,
    current_user=Depends(
        get_current_user_with_permissions([Permission.JOB_TASK_DELETE])
    ),
):
    task = await session.get(JobTask, task_id)
    if not task:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Task not found"
        )

    try:
        await session.delete(task)
        await session.commit()
        return {"message": "Task deleted"}
    except Exception as e:
        await session.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
