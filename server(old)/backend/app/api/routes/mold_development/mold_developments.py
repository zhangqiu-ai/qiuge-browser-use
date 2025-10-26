from typing import List, Optional
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlmodel import select
from datetime import datetime

from app.api.deps import (
    AsyncSessionDep,
    CurrentUser,
    get_current_active_user,
    get_current_active_superuser,
    get_current_user_with_permissions
)
from app.models.user import User
from app.models.role.types import Permission
from app.models.mold_development.mold_development import (
    MoldDevelopment,
    MoldDevelopmentCreate,
    MoldDevelopmentUpdate,
    MoldDevelopmentPublic,
    MoldDevelopmentsPublic,
    DevelopmentStage,
    DevelopmentStatus,
)
from app.utils.utils import cn_now

router = APIRouter(
    prefix="/mold-developments",
    tags=["mold-developments"]
)

@router.get("/stages", response_model=dict)
def get_development_stages():
    """获取所有开发阶段"""
    return {
        stage_name: stage_value
        for stage_name, stage_value in vars(DevelopmentStage).items()
        if not stage_name.startswith("_")
    }

@router.get("/statuses", response_model=dict)
def get_development_statuses():
    """获取所有开发状态"""
    return {
        status_name: status_value
        for status_name, status_value in vars(DevelopmentStatus).items()
        if not status_name.startswith("_")
    }

@router.post("", response_model=MoldDevelopmentPublic)
async def create_mold_development(
    *,
    session: AsyncSessionDep,
    development_in: MoldDevelopmentCreate,
    current_user: User = Depends(get_current_user_with_permissions([Permission.MOLD_DEVELOPMENT_CREATE])),
):
    """创建模具开发进度记录"""
    try:
        development = MoldDevelopment(**development_in.dict())
        session.add(development)
        await session.commit()
        await session.refresh(development)
        return development
    except Exception as e:
        await session.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

@router.get("", response_model=MoldDevelopmentsPublic)
async def get_mold_developments(
    *,
    session: AsyncSessionDep,
    skip: int = 0,
    limit: int = 100,
    mold_id: Optional[UUID] = None,
    project_id: Optional[UUID] = None,
    stage: Optional[str] = None,
    status: Optional[str] = None,
    assigned_to_id: Optional[UUID] = None,
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    current_user: User = Depends(get_current_user_with_permissions([Permission.MOLD_DEVELOPMENT_READ])),
):
    """获取模具开发进度记录列表"""
    query = select(MoldDevelopment)
    
    # 应用过滤条件
    if mold_id:
        query = query.where(MoldDevelopment.mold_id == mold_id)
    if project_id:
        query = query.where(MoldDevelopment.project_id == project_id)
    if stage:
        query = query.where(MoldDevelopment.stage == stage)
    if status:
        query = query.where(MoldDevelopment.status == status)
    if assigned_to_id:
        query = query.where(MoldDevelopment.assigned_to_id == assigned_to_id)
    if start_date:
        query = query.where(MoldDevelopment.created_at >= start_date)
    if end_date:
        query = query.where(MoldDevelopment.created_at <= end_date)

    result = await session.exec(query)
    total = len(result.all())
    
    result = await session.exec(query.offset(skip).limit(limit))
    developments = result.all()
    
    return MoldDevelopmentsPublic(data=developments, count=total)

@router.get("/{development_id}", response_model=MoldDevelopmentPublic)
async def get_mold_development(
    development_id: UUID,
    session: AsyncSessionDep,
    current_user: User = Depends(get_current_user_with_permissions([Permission.MOLD_DEVELOPMENT_READ])),
):
    """获取单个模具开发进度记录"""
    development = await session.get(MoldDevelopment, development_id)
    if not development:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, 
            detail="Development record not found"
        )
    return development

@router.put("/{development_id}", response_model=MoldDevelopmentPublic)
async def update_mold_development(
    *,
    session: AsyncSessionDep,
    development_id: UUID,
    development_in: MoldDevelopmentUpdate,
    current_user: User = Depends(get_current_user_with_permissions([Permission.MOLD_DEVELOPMENT_UPDATE])),
):
    """更新模具开发进度记录"""
    development = await session.get(MoldDevelopment, development_id)
    if not development:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, 
            detail="Development record not found"
        )
    
    try:
        update_data = development_in.dict(exclude_unset=True)
        for field, value in update_data.items():
            setattr(development, field, value)
        
        development.updated_at = cn_now()
        session.add(development)
        await session.commit()
        await session.refresh(development)
        return development
    except Exception as e:
        await session.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

@router.delete("/{development_id}")
async def delete_mold_development(
    *,
    session: AsyncSessionDep,
    development_id: UUID,
    current_user: User = Depends(get_current_user_with_permissions([Permission.MOLD_DEVELOPMENT_DELETE])),
):
    """删除模具开发进度记录"""
    development = await session.get(MoldDevelopment, development_id)
    if not development:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, 
            detail="Development record not found"
        )
    
    try:
        await session.delete(development)
        await session.commit()
        return {"message": "Development record deleted successfully"}
    except Exception as e:
        await session.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

@router.post("/{development_id}/issues")
async def add_development_issue(
    *,
    session: AsyncSessionDep,
    development_id: UUID,
    issue: dict,
    current_user: User = Depends(get_current_user_with_permissions([Permission.MOLD_DEVELOPMENT_UPDATE])),
):
    """添加开发问题"""
    development = await session.get(MoldDevelopment, development_id)
    if not development:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, 
            detail="Development record not found"
        )
    
    try:
        # 添加问题创建信息
        issue["created_at"] = cn_now().isoformat()
        issue["created_by"] = str(current_user.id)
        
        if development.issues is None:
            development.issues = []
        development.issues.append(issue)
        
        development.updated_at = cn_now()
        session.add(development)
        await session.commit()
        await session.refresh(development)
        return development
    except Exception as e:
        await session.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

@router.post("/{development_id}/attachments")
async def add_development_attachment(
    *,
    session: AsyncSessionDep,
    development_id: UUID,
    attachment: dict,
    current_user: User = Depends(get_current_user_with_permissions([Permission.MOLD_DEVELOPMENT_UPDATE])),
):
    """添加开发附件"""
    development = await session.get(MoldDevelopment, development_id)
    if not development:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, 
            detail="Development record not found"
        )
    
    try:
        # 添加附件上传信息
        attachment["uploaded_at"] = cn_now().isoformat()
        attachment["uploaded_by"] = str(current_user.id)
        
        if development.attachments is None:
            development.attachments = []
        development.attachments.append(attachment)
        
        development.updated_at = cn_now()
        session.add(development)
        await session.commit()
        await session.refresh(development)
        return development
    except Exception as e:
        await session.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e)) 