from typing import List, Optional
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlmodel import select
from datetime import datetime

from app.api.deps import (
    AsyncSessionDep,
    CurrentUser,
    get_current_user_with_permissions
)
from app.models.user import User
from app.models.role.types import Permission
from app.models.mold_modification.mold_modification import (
    MoldModification,
    MoldModificationCreate,
    MoldModificationUpdate,
    MoldModificationPublic,
    MoldModificationsPublic,
    AssigneeCreate,
    AssigneeUpdate,
    ModificationStatus,
    ModificationReasonType,
    ModificationRoleType,
    MoldModificationAssignee
)
from app.utils.utils import cn_now

router = APIRouter(
    prefix="/mold-modifications",
    tags=["mold-modifications"]
)

@router.get("/role-types", response_model=dict)
def get_modification_role_types():
    """获取所有改模角色类型"""
    return {
        role_name: role_value
        for role_name, role_value in vars(ModificationRoleType).items()
        if not role_name.startswith("_")
    }

@router.get("/reason-types", response_model=dict)
def get_modification_reason_types():
    """获取所有改模原因类型"""
    return {
        reason_name: reason_value
        for reason_name, reason_value in vars(ModificationReasonType).items()
        if not reason_name.startswith("_")
    }

@router.get("/statuses", response_model=dict)
def get_modification_statuses():
    """获取所有改模状态"""
    return {
        status_name: status_value
        for status_name, status_value in vars(ModificationStatus).items()
        if not status_name.startswith("_")
    }

@router.post("", response_model=MoldModificationPublic)
async def create_mold_modification(
    *,
    session: AsyncSessionDep,
    modification_in: MoldModificationCreate,
    current_user: User = Depends(get_current_user_with_permissions([Permission.MOLD_DEVELOPMENT_CREATE])),
):
    """创建模具改模记录"""
    try:
        modification = MoldModification(**modification_in.dict())
        session.add(modification)
        await session.commit()
        await session.refresh(modification)
        
        # 创建返回对象
        return MoldModificationPublic(
            **modification.dict(),
            assignees=[]
        )
    except Exception as e:
        await session.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

@router.get("", response_model=MoldModificationsPublic)
async def get_mold_modifications(
    *,
    session: AsyncSessionDep,
    skip: int = 0,
    limit: int = 100,
    mold_id: Optional[UUID] = None,
    project_id: Optional[UUID] = None,
    development_id: Optional[UUID] = None,
    status: Optional[str] = None,
    reason_type: Optional[str] = None,
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    current_user: User = Depends(get_current_user_with_permissions([Permission.MOLD_DEVELOPMENT_READ])),
):
    """获取模具改模记录列表"""
    # 使用 joinedload 预加载关联数据
    from sqlalchemy.orm import selectinload
    query = select(MoldModification).options(
        selectinload(MoldModification.assignees).selectinload(MoldModificationAssignee.user),
        selectinload(MoldModification.assignees).selectinload(MoldModificationAssignee.position),
        selectinload(MoldModification.mold),
        selectinload(MoldModification.project),
        selectinload(MoldModification.development),
    )
    
    # 应用过滤条件
    if mold_id:
        query = query.where(MoldModification.mold_id == mold_id)
    if project_id:
        query = query.where(MoldModification.project_id == project_id)
    if development_id:
        query = query.where(MoldModification.development_id == development_id)
    if status:
        query = query.where(MoldModification.status == status)
    if reason_type:
        query = query.where(MoldModification.reason_type == reason_type)
    if start_date:
        query = query.where(MoldModification.created_at >= start_date)
    if end_date:
        query = query.where(MoldModification.created_at <= end_date)

    # 先获取总数
    count_result = await session.exec(query)
    total = len(count_result.all())
    
    # 获取分页数据
    result = await session.exec(query.offset(skip).limit(limit))
    modifications = result.all()
    
    # 手动加载关联数据
    for modification in modifications:
        # 预加载 assignees 关系
        assignees_query = select(MoldModificationAssignee).where(
            MoldModificationAssignee.modification_id == modification.id
        )
        assignees_result = await session.exec(assignees_query)
        modification.assignees = assignees_result.all()
    
    return MoldModificationsPublic(data=modifications, count=total)

@router.get("/{modification_id}", response_model=MoldModificationPublic)
async def get_mold_modification(
    modification_id: UUID,
    session: AsyncSessionDep,
    current_user: User = Depends(get_current_user_with_permissions([Permission.MOLD_DEVELOPMENT_READ])),
):
    """获取单个模具改模记录"""
    modification = await session.get(MoldModification, modification_id)
    if not modification:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, 
            detail="Modification record not found"
        )
    return modification

@router.put("/{modification_id}", response_model=MoldModificationPublic)
async def update_mold_modification(
    *,
    session: AsyncSessionDep,
    modification_id: UUID,
    modification_in: MoldModificationUpdate,
    current_user: User = Depends(get_current_user_with_permissions([Permission.MOLD_DEVELOPMENT_UPDATE])),
):
    """更新模具改模记录"""
    # 使用 joinedload 预加载关联数据
    from sqlalchemy.orm import selectinload
    query = select(MoldModification).where(MoldModification.id == modification_id).options(
        selectinload(MoldModification.assignees).selectinload(MoldModificationAssignee.user),
        selectinload(MoldModification.assignees).selectinload(MoldModificationAssignee.position),
        selectinload(MoldModification.mold),
        selectinload(MoldModification.project),
        selectinload(MoldModification.development),
    )
    result = await session.exec(query)
    modification = result.first()
    
    if not modification:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, 
            detail="Modification record not found"
        )
    
    try:
        update_data = modification_in.dict(exclude_unset=True)
        for field, value in update_data.items():
            setattr(modification, field, value)
        
        modification.updated_at = cn_now()
        session.add(modification)
        await session.commit()
        await session.refresh(modification)
        
        # 手动加载关联数据
        assignees_query = select(MoldModificationAssignee).where(
            MoldModificationAssignee.modification_id == modification.id
        )
        assignees_result = await session.exec(assignees_query)
        modification.assignees = assignees_result.all()
        
        return modification
    except Exception as e:
        await session.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

@router.delete("/{modification_id}")
async def delete_mold_modification(
    *,
    session: AsyncSessionDep,
    modification_id: UUID,
    current_user: User = Depends(get_current_user_with_permissions([Permission.MOLD_DEVELOPMENT_DELETE])),
):
    """删除模具改模记录"""
    modification = await session.get(MoldModification, modification_id)
    if not modification:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, 
            detail="Modification record not found"
        )
    
    try:
        await session.delete(modification)
        await session.commit()
        return {"message": "Modification record deleted successfully"}
    except Exception as e:
        await session.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

@router.post("/{modification_id}/assignees", response_model=MoldModificationPublic)
async def add_modification_assignee(
    *,
    session: AsyncSessionDep,
    modification_id: UUID,
    assignee_in: AssigneeCreate,
    current_user: User = Depends(get_current_user_with_permissions([Permission.MOLD_DEVELOPMENT_UPDATE])),
):
    """添加改模负责人"""
    modification = await session.get(MoldModification, modification_id)
    if not modification:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, 
            detail="Modification record not found"
        )
    
    try:
        from app.models.mold_modification.mold_modification import MoldModificationAssignee
        assignee = MoldModificationAssignee(
            modification_id=modification_id,
            **assignee_in.dict()
        )
        session.add(assignee)
        await session.commit()
        await session.refresh(modification)
        return modification
    except Exception as e:
        await session.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

@router.put("/{modification_id}/assignees/{assignee_id}", response_model=MoldModificationPublic)
async def update_modification_assignee(
    *,
    session: AsyncSessionDep,
    modification_id: UUID,
    assignee_id: UUID,
    assignee_in: AssigneeUpdate,
    current_user: User = Depends(get_current_user_with_permissions([Permission.MOLD_DEVELOPMENT_UPDATE])),
):
    """更新改模负责人信息"""
    from app.models.mold_modification.mold_modification import MoldModificationAssignee
    assignee = await session.get(MoldModificationAssignee, assignee_id)
    if not assignee or assignee.modification_id != modification_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, 
            detail="Assignee not found"
        )
    
    try:
        update_data = assignee_in.dict(exclude_unset=True)
        for field, value in update_data.items():
            setattr(assignee, field, value)
        
        assignee.updated_at = cn_now()
        session.add(assignee)
        await session.commit()
        
        modification = await session.get(MoldModification, modification_id)
        return modification
    except Exception as e:
        await session.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

@router.delete("/{modification_id}/assignees/{assignee_id}", response_model=MoldModificationPublic)
async def delete_modification_assignee(
    *,
    session: AsyncSessionDep,
    modification_id: UUID,
    assignee_id: UUID,
    current_user: User = Depends(get_current_user_with_permissions([Permission.MOLD_DEVELOPMENT_UPDATE])),
):
    """删除改模负责人"""
    from app.models.mold_modification.mold_modification import MoldModificationAssignee
    assignee = await session.get(MoldModificationAssignee, assignee_id)
    if not assignee or assignee.modification_id != modification_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, 
            detail="Assignee not found"
        )
    
    try:
        await session.delete(assignee)
        await session.commit()
        
        modification = await session.get(MoldModification, modification_id)
        return modification
    except Exception as e:
        await session.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e)) 