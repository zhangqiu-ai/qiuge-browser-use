from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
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
from app.utils.utils import cn_now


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
    current_user=Depends(
        get_current_user_with_permissions([Permission.JOB_TASK_CREATE])
    ),
):
    try:
        print(f"🔧 Backend received task data: {task_in.dict()}")
        print(f"🖼️ Backend images data: {task_in.images}")

        task = JobTask(**task_in.dict())
        print(f"💾 Backend created task object: {task}")
        print(f"🖼️ Backend task images: {task.images}")

        session.add(task)
        await session.commit()
        await session.refresh(task)

        print(f"✅ Backend saved task: {task}")
        print(f"🖼️ Backend final images: {task.images}")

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
