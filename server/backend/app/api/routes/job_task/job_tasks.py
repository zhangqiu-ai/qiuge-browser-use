from typing import Optional
from uuid import UUID
import json

from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlmodel import select

from app.api.deps import AsyncSessionDep, get_current_user_with_permissions
from app.models.user import User
from app.models.role.types import Permission
from app.models.job_task.job_task import (
    JobTask,
    JobTaskCreate,
    JobTaskUpdate,
    JobTaskPublic,
    JobTasksPublic,
    JobTaskTreeNode,
    JobTaskTreePublic,
    JobTaskMoveRequest,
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

        # 处理父子任务层级
        if task_in.parent_task_id:
            # 检查父任务是否存在
            parent_task = await session.get(JobTask, task_in.parent_task_id)
            if not parent_task:
                raise HTTPException(status_code=404, detail="Parent task not found")
            
            # 防止循环引用（虽然是新任务不会有子任务，但保持一致性）
            task.task_level = parent_task.task_level + 1
            
            # 获取同级任务的最大order，新任务排在最后
            result = await session.exec(
                select(JobTask.task_order)
                .where(JobTask.parent_task_id == task_in.parent_task_id)
                .order_by(JobTask.task_order.desc())
                .limit(1)
            )
            max_order = result.first()
            task.task_order = (max_order + 1) if max_order is not None else 0
        else:
            # 顶级任务
            task.task_level = 0
            # 获取顶级任务的最大order
            result = await session.exec(
                select(JobTask.task_order)
                .where(JobTask.parent_task_id.is_(None))
                .order_by(JobTask.task_order.desc())
                .limit(1)
            )
            max_order = result.first()
            task.task_order = (max_order + 1) if max_order is not None else 0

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
    show_archived: Optional[bool] = None,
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
    
    # 归档状态过滤
    if show_archived is not None:
        if show_archived:
            query = query.where(JobTask.status == JobTaskStatus.ARCHIVED)
        else:
            query = query.where(JobTask.status != JobTaskStatus.ARCHIVED)

    # 按层级排序：先按task_level，再按task_order
    query = query.order_by(JobTask.task_level.asc(), JobTask.task_order.asc())
    
    result_all = await session.exec(query)
    total = len(result_all.all())

    result = await session.exec(query.offset(skip).limit(limit))
    items = result.all()
    return JobTasksPublic(data=items, count=total)


@router.get("/tree", response_model=JobTaskTreePublic)
async def list_job_tasks_tree(
    *,
    session: AsyncSessionDep,
    mold_id: Optional[UUID] = None,
    product_id: Optional[UUID] = None,
    assigned_to_id: Optional[UUID] = None,
    handover_user_id: Optional[UUID] = None,
    status: Optional[str] = None,
    show_archived: Optional[bool] = None,
    current_user: User = Depends(
        get_current_user_with_permissions([Permission.JOB_TASK_READ])
    ),
):
    """获取任务的树形结构"""
    query = select(JobTask)

    # 权限控制逻辑同list_job_tasks
    user_permissions = set(current_user.permissions or [])
    is_admin = (
        current_user.is_superuser or 
        Permission.JOB_TASK_CREATE.value in user_permissions or 
        Permission.JOB_TASK_DELETE.value in user_permissions
    )
    
    if not is_admin:
        user_filter = (
            (JobTask.created_by_id == current_user.id) |
            (JobTask.assigned_to_id == current_user.id) |
            (JobTask.handover_user_id == current_user.id)
        )
        query = query.where(user_filter)

    # 应用过滤条件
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
    
    # 归档状态过滤
    if show_archived is not None:
        if show_archived:
            query = query.where(JobTask.status == JobTaskStatus.ARCHIVED)
        else:
            query = query.where(JobTask.status != JobTaskStatus.ARCHIVED)

    # 获取所有任务并按层级排序
    query = query.order_by(JobTask.task_level.asc(), JobTask.task_order.asc())
    result = await session.exec(query)
    all_tasks = result.all()
    
    # 构建树形结构
    task_dict = {task.id: task for task in all_tasks}
    root_tasks = []
    
    for task in all_tasks:
        if task.parent_task_id is None:
            # 顶级任务
            root_tasks.append(_build_task_tree(task, task_dict))
        
    return JobTaskTreePublic(data=root_tasks, count=len(all_tasks))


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
    state_result = await session.exec(select(JobTaskUserState).where(JobTaskUserState.user_id == current_user.id, JobTaskUserState.is_read == False))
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
    state.is_read = True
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
        # 检查是否有子任务，如果有则不能删除
        result = await session.exec(select(JobTask).where(JobTask.parent_task_id == task_id))
        if result.first():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST, 
                detail="Cannot delete task with sub-tasks. Delete sub-tasks first."
            )
        
        # 直接删除任务，级联删除会自动处理相关记录
        await session.delete(task)
        await session.commit()
        return {"message": "Task deleted"}
    except Exception as e:
        await session.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))


def _build_task_tree(task: JobTask, task_dict: dict) -> JobTaskTreeNode:
    """递归构建任务树"""
    # 手动创建 JobTaskTreeNode，避免 from_orm 的问题
    task_public = JobTaskTreeNode(
        id=task.id,
        created_by_id=task.created_by_id,
        title=task.title,
        task_content=task.task_content,
        priority=task.priority,
        notes=task.notes,
        task_level=task.task_level,
        task_order=task.task_order,
        accepted_at=task.accepted_at,
        required_completion_at=task.required_completion_at,
        planned_completion_at=task.planned_completion_at,
        actual_completion_at=task.actual_completion_at,
        status=task.status,
        images=task.images,
        product_update_status=task.product_update_status,
        drawing_upload_status=task.drawing_upload_status,
        parent_task_id=task.parent_task_id,
        mold_id=task.mold_id,
        product_id=task.product_id,
        assigned_to_id=task.assigned_to_id,
        handover_user_id=task.handover_user_id,
        created_at=task.created_at,
        updated_at=task.updated_at,
        sub_tasks=[]
    )
    
    # 查找子任务
    for task_id, potential_child in task_dict.items():
        if potential_child.parent_task_id == task.id:
            child_tree = _build_task_tree(potential_child, task_dict)
            task_public.sub_tasks.append(child_tree)
    
    # 按task_order排序子任务
    if task_public.sub_tasks:
        task_public.sub_tasks.sort(key=lambda x: x.task_order)
    
    return task_public


@router.post("/{task_id}/move", response_model=JobTaskPublic)
async def move_job_task(
    *,
    task_id: UUID,
    move_request: JobTaskMoveRequest,
    session: AsyncSessionDep,
    current_user=Depends(
        get_current_user_with_permissions([Permission.JOB_TASK_UPDATE])
    ),
):
    """移动任务到新的父任务下或调整排序"""
    task = await session.get(JobTask, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")

    # 验证新父任务是否存在（如果指定了的话）
    new_parent = None
    if move_request.parent_task_id:
        new_parent = await session.get(JobTask, move_request.parent_task_id)
        if not new_parent:
            raise HTTPException(status_code=404, detail="Parent task not found")
        
        # 检查是否会造成循环引用
        if task_id == move_request.parent_task_id:
            raise HTTPException(status_code=400, detail="Task cannot be parent of itself")
        
        # 检查新父任务不是当前任务的后代
        descendant_ids = task.get_all_descendant_ids()
        if move_request.parent_task_id in descendant_ids:
            raise HTTPException(status_code=400, detail="Cannot move task to its descendant")

    try:
        # 更新任务的父子关系
        old_parent_id = task.parent_task_id
        old_level = task.task_level
        
        task.parent_task_id = move_request.parent_task_id
        task.task_order = move_request.new_order
        
        # 更新层级
        if move_request.parent_task_id is None:
            task.update_task_level(0)
        else:
            task.update_task_level(new_parent.task_level + 1)

        # 调整同级任务的排序
        # 先处理新位置的排序调整
        if move_request.parent_task_id != old_parent_id:
            # 移动到不同的父任务下，需要调整两边的排序
            # 调整新父任务下的其他任务排序
            siblings_query = select(JobTask).where(
                JobTask.parent_task_id == move_request.parent_task_id,
                JobTask.id != task_id,
                JobTask.task_order >= move_request.new_order
            )
            siblings_result = await session.exec(siblings_query)
            for sibling in siblings_result.all():
                sibling.task_order += 1
                session.add(sibling)

            # 调整原父任务下的其他任务排序（填补空隙）
            old_siblings_query = select(JobTask).where(
                JobTask.parent_task_id == old_parent_id,
                JobTask.id != task_id,
                JobTask.task_order > task.task_order
            )
            old_siblings_result = await session.exec(old_siblings_query)
            for old_sibling in old_siblings_result.all():
                old_sibling.task_order -= 1
                session.add(old_sibling)
        
        session.add(task)
        await session.commit()
        await session.refresh(task)
        
        # 记录日志
        session.add(
            JobTaskLog(
                task_id=task.id,
                user_id=current_user.id,
                log_type="move",
                content=f"任务移动到新位置：层级{task.task_level}，排序{task.task_order}"
            )
        )
        await session.commit()
        
        return task
        
    except Exception as e:
        await session.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
