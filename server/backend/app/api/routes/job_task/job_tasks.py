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


def is_user_related_to_task(user_id: UUID, task: JobTask) -> bool:
    """检查用户是否与任务相关"""
    return (
        task.created_by_id == user_id or 
        task.assigned_to_id == user_id or 
        task.handover_user_id == user_id
    )
from app.core.redis.redis import get_redis
from app.my_logger import log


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
                user_id=current_user.id,
                log_type="create",
                content=f"任务创建，指派给 {str(task.assigned_to_id)}",
            )
        )
        
        # unread state for assignee
        if task.assigned_to_id:
            state = JobTaskUserState(
                task_id=task.id,
                user_id=task.assigned_to_id,
                is_read=False,
                last_viewed_at=cn_now(),
            )
            session.add(state)
            
        # unread state for creator
        creator_state = JobTaskUserState(
            task_id=task.id,
            user_id=current_user.id,
            is_read=True,  # Creator has seen it
            last_viewed_at=cn_now(),
        )
        session.add(creator_state)
        
        await session.commit()

        # publish to assignee via Redis channel (fire-and-forget)
        try:
            if task.assigned_to_id:
                redis = await get_redis(request)
                await redis.publish(
                    f"job_task_notifications:{task.assigned_to_id}",
                    json.dumps({
                        "type": "JOB_TASK_ASSIGNED",
                        "payload": {
                            "id": str(task.id),
                            "title": task.title,
                            "task_content": task.task_content,
                            "priority": task.priority,
                            "assigned_to_id": str(task.assigned_to_id),
                            "created_by_id": str(current_user.id),
                        }
                    }),
                )
        except Exception as e:
            # do not fail the request because of push errors
            log.error(f"Failed to publish Redis message: {e}")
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

    # 权限控制：通过权限判断用户类型
    # 如果用户没有创建或删除任务权限，说明是普通用户，只能看到相关任务
    user_permissions = set(current_user.permissions or [])
    is_admin = (
        current_user.is_superuser or 
        Permission.JOB_TASK_CREATE.value in user_permissions or 
        Permission.JOB_TASK_DELETE.value in user_permissions
    )
    
    if not is_admin:  # 普通用户
        # 只能看到自己创建的、被分配的、或作为交接人的任务
        user_filter = (
            (JobTask.created_by_id == current_user.id) |
            (JobTask.assigned_to_id == current_user.id) |
            (JobTask.handover_user_id == current_user.id)
        )
        query = query.where(user_filter)
    # 管理员可以看到所有任务，不添加额外过滤条件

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
    
    # 权限控制：通过权限判断用户类型
    user_permissions = set(current_user.permissions or [])
    is_admin = (
        current_user.is_superuser or 
        Permission.JOB_TASK_CREATE.value in user_permissions or 
        Permission.JOB_TASK_DELETE.value in user_permissions
    )
    
    if not is_admin:  # 普通用户
        # 只能查看自己创建的、被分配的、或作为交接人的任务
        if not (task.created_by_id == current_user.id or 
                task.assigned_to_id == current_user.id or 
                task.handover_user_id == current_user.id):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN, detail="Access denied"
            )
    # 管理员可以查看所有任务
    
    return task


@router.put("/{task_id}", response_model=JobTaskPublic)
async def update_job_task(
    *,
    task_id: UUID,
    session: AsyncSessionDep,
    task_in: JobTaskUpdate,
    request: Request,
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
        # 记录更新前的重要字段
        old_assigned_to_id = task.assigned_to_id
        old_handover_user_id = task.handover_user_id
        old_title = task.title
        old_priority = task.priority
        old_required_completion_at = task.required_completion_at
        
        update_data = task_in.dict(exclude_unset=True)
        changes = []
        
        # 检测并记录字段变更
        for field, value in update_data.items():
            old_value = getattr(task, field)
            if old_value != value:
                if field == "assigned_to_id":
                    changes.append(f"负责人从 {old_assigned_to_id} 更改为 {value}")
                elif field == "handover_user_id":
                    changes.append(f"交接人从 {old_handover_user_id} 更改为 {value}")
                elif field == "title":
                    changes.append(f"标题从 '{old_title}' 更改为 '{value}'")
                elif field == "priority":
                    changes.append(f"优先级从 {old_priority} 更改为 {value}")
                elif field == "required_completion_at":
                    changes.append(f"要求完成时间已更新")
                else:
                    changes.append(f"{field} 已更新")
                setattr(task, field, value)
        
        if not changes:
            # 没有实际更改
            return task
            
        task.updated_at = cn_now()
        session.add(task)
        
        # 记录更新日志
        change_summary = "任务已更新: " + ", ".join(changes)
        session.add(JobTaskLog(
            task_id=task.id, 
            user_id=current_user.id, 
            log_type="update", 
            content=change_summary
        ))
        
        await session.commit()
        
        # 发送通知给相关人员
        try:
            redis = await get_redis(request)
            notification_payload = {
                "type": "JOB_TASK_UPDATED",
                "payload": {
                    "id": str(task.id),
                    "title": task.title,
                    "task_content": task.task_content,
                    "priority": task.priority,
                    "updaterName": current_user.nickname or current_user.username or "用户",
                    "changes": changes,
                }
            }
            
            # 通知当前负责人（如果不是更新者）
            if task.assigned_to_id and task.assigned_to_id != current_user.id:
                await redis.publish(
                    f"job_task_notifications:{task.assigned_to_id}",
                    json.dumps(notification_payload),
                )
            
            # 通知交接人（如果存在且不是更新者和负责人）
            if (task.handover_user_id and 
                task.handover_user_id != current_user.id and 
                task.handover_user_id != task.assigned_to_id):
                await redis.publish(
                    f"job_task_notifications:{task.handover_user_id}",
                    json.dumps(notification_payload),
                )
            
            # 通知创建者（如果不是更新者）
            if task.created_by_id and task.created_by_id != current_user.id:
                await redis.publish(
                    f"job_task_notifications:{task.created_by_id}",
                    json.dumps(notification_payload),
                )
                
            # 如果负责人发生变更，需要特别通知
            if old_assigned_to_id != task.assigned_to_id:
                # 通知原负责人
                if old_assigned_to_id and old_assigned_to_id != current_user.id:
                    await redis.publish(
                        f"job_task_notifications:{old_assigned_to_id}",
                        json.dumps({
                            "type": "JOB_TASK_REASSIGNED",
                            "payload": {
                                "id": str(task.id),
                                "title": task.title,
                                "message": "您已不再是此任务的负责人",
                                "updaterName": current_user.nickname or current_user.username or "用户",
                            }
                        }),
                    )
                
                # 通知新负责人
                if task.assigned_to_id and task.assigned_to_id != current_user.id:
                    await redis.publish(
                        f"job_task_notifications:{task.assigned_to_id}",
                        json.dumps({
                            "type": "JOB_TASK_ASSIGNED",
                            "payload": {
                                "id": str(task.id),
                                "title": task.title,
                                "task_content": task.task_content,
                                "priority": task.priority,
                                "message": "您被指派为此任务的新负责人",
                                "updaterName": current_user.nickname or current_user.username or "用户",
                            }
                        }),
                    )
        except Exception as e:
            log.error(f"Failed to publish Redis message: {e}")
            pass
        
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
    session.add(JobTaskLog(task_id=task.id, user_id=current_user.id, log_type="accept", content="已接收任务"))
    await session.commit()
    
    # Publish Redis notification to creator
    try:
        if task.created_by_id:
            redis = await get_redis(request)
            await redis.publish(
                f"job_task_notifications:{task.created_by_id}",
                json.dumps({
                    "type": "JOB_TASK_STATUS_UPDATE",
                    "payload": {
                        "taskId": str(task.id),
                        "newStatus": "IN_PROGRESS",
                        "oldStatus": "PENDING",
                        "updaterName": current_user.nickname or current_user.username or "用户",
                    }
                }),
            )
    except Exception as e:
        log.error(f"Failed to publish Redis message: {e}")
        pass
    await session.refresh(task)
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
    session.add(JobTaskLog(task_id=task.id, user_id=current_user.id, log_type="complete", content="标记完成"))
    await session.commit()
    
    # Publish Redis notification to creator and handover user
    try:
        redis = await get_redis(request)
        notification_payload = {
            "type": "JOB_TASK_STATUS_UPDATE",
            "payload": {
                "taskId": str(task.id),
                "newStatus": "COMPLETED",
                "oldStatus": "IN_PROGRESS",
                "updaterName": current_user.nickname or current_user.username or "用户",
            }
        }
        
        # Notify creator
        if task.created_by_id:
            await redis.publish(
                f"job_task_notifications:{task.created_by_id}",
                json.dumps(notification_payload),
            )
        
        # Notify handover user if exists
        if task.handover_user_id and task.handover_user_id != task.created_by_id:
            await redis.publish(
                f"job_task_notifications:{task.handover_user_id}",
                json.dumps(notification_payload),
            )
    except Exception as e:
        log.error(f"Failed to publish Redis message: {e}")
        pass
        
    await session.refresh(task)
    return task


@router.post("/{task_id}/archive", response_model=JobTaskPublic)
async def archive_job_task(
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
    if task.created_by_id != current_user.id:
        raise HTTPException(status_code=403, detail="Only creator can archive the task")

    task.status = JobTaskStatus.ARCHIVED
    task.updated_at = cn_now()
    session.add(task)
    session.add(JobTaskLog(task_id=task.id, user_id=current_user.id, log_type="archive", content="已归档"))
    await session.commit()
    
    # Publish Redis notification to assignee and handover user
    try:
        redis = await get_redis(request)
        notification_payload = {
            "type": "JOB_TASK_STATUS_UPDATE",
            "payload": {
                "taskId": str(task.id),
                "newStatus": "ARCHIVED",
                "oldStatus": "COMPLETED",
                "updaterName": current_user.nickname or current_user.username or "用户",
            }
        }
        
        # Notify assignee (负责人)
        if task.assigned_to_id:
            await redis.publish(
                f"job_task_notifications:{task.assigned_to_id}",
                json.dumps(notification_payload),
            )
        
        # Notify handover user if exists (交接人)
        if task.handover_user_id and task.handover_user_id != task.assigned_to_id:
            await redis.publish(
                f"job_task_notifications:{task.handover_user_id}",
                json.dumps(notification_payload),
            )
    except Exception as e:
        log.error(f"Failed to publish Redis message: {e}")
        pass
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
        # 直接删除任务，级联删除会自动处理相关记录
        await session.delete(task)
        await session.commit()
        return {"message": "Task deleted"}
    except Exception as e:
        await session.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
