from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlmodel import select

from app.api.deps import AsyncSessionDep, get_current_user_with_permissions
from app.models.role.types import Permission
from app.models.personal_task.personal_task import (
    PersonalTask,
    PersonalTaskCreate,
    PersonalTaskUpdate,
    PersonalTaskPublic,
    PersonalTasksPublic,
    PersonalTaskStatus,
    ProductUpdateStatus,
    DrawingUploadStatus,
)
from app.utils.utils import cn_now


router = APIRouter(prefix="/personal-tasks", tags=["personal-tasks"])


@router.get("/statuses", response_model=dict)
def get_personal_task_statuses():
    return {k: v for k, v in vars(PersonalTaskStatus).items() if not k.startswith("_")}


@router.get("/product-update-statuses", response_model=dict)
def get_product_update_statuses():
    return {k: v for k, v in vars(ProductUpdateStatus).items() if not k.startswith("_")}


@router.get("/drawing-upload-statuses", response_model=dict)
def get_drawing_upload_statuses():
    return {k: v for k, v in vars(DrawingUploadStatus).items() if not k.startswith("_")}


@router.post("", response_model=PersonalTaskPublic)
async def create_personal_task(
    *,
    session: AsyncSessionDep,
    task_in: PersonalTaskCreate,
    current_user=Depends(get_current_user_with_permissions([Permission.PERSONAL_TASK_CREATE])),
):
    try:
        print(f"🔧 Backend received task data: {task_in.dict()}")
        print(f"🖼️ Backend images data: {task_in.images}")
        
        task = PersonalTask(**task_in.dict())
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


@router.get("", response_model=PersonalTasksPublic)
async def list_personal_tasks(
    *,
    session: AsyncSessionDep,
    skip: int = 0,
    limit: int = 100,
    mold_id: Optional[UUID] = None,
    product_id: Optional[UUID] = None,
    assigned_to_id: Optional[UUID] = None,
    handover_user_id: Optional[UUID] = None,
    status: Optional[str] = None,
    current_user=Depends(get_current_user_with_permissions([Permission.PERSONAL_TASK_READ])),
):
    query = select(PersonalTask)

    if mold_id:
        query = query.where(PersonalTask.mold_id == mold_id)
    if product_id:
        query = query.where(PersonalTask.product_id == product_id)
    if assigned_to_id:
        query = query.where(PersonalTask.assigned_to_id == assigned_to_id)
    if handover_user_id:
        query = query.where(PersonalTask.handover_user_id == handover_user_id)
    if status:
        query = query.where(PersonalTask.status == status)

    result_all = await session.exec(query)
    total = len(result_all.all())

    result = await session.exec(query.offset(skip).limit(limit))
    items = result.all()
    return PersonalTasksPublic(data=items, count=total)


@router.get("/{task_id}", response_model=PersonalTaskPublic)
async def get_personal_task(
    task_id: UUID,
    session: AsyncSessionDep,
    current_user=Depends(get_current_user_with_permissions([Permission.PERSONAL_TASK_READ])),
):
    task = await session.get(PersonalTask, task_id)
    if not task:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")
    return task


@router.put("/{task_id}", response_model=PersonalTaskPublic)
async def update_personal_task(
    *,
    task_id: UUID,
    session: AsyncSessionDep,
    task_in: PersonalTaskUpdate,
    current_user=Depends(get_current_user_with_permissions([Permission.PERSONAL_TASK_UPDATE])),
):
    task = await session.get(PersonalTask, task_id)
    if not task:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")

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
async def delete_personal_task(
    task_id: UUID,
    session: AsyncSessionDep,
    current_user=Depends(get_current_user_with_permissions([Permission.PERSONAL_TASK_DELETE])),
):
    task = await session.get(PersonalTask, task_id)
    if not task:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")

    try:
        await session.delete(task)
        await session.commit()
        return {"message": "Task deleted"}
    except Exception as e:
        await session.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))


