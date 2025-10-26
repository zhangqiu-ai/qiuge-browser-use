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
from app.models.project.project import (
    Project,
    ProjectCreate,
    ProjectUpdate,
    ProjectPublic,
    ProjectsPublic,
    ProjectStatus,
    ProjectType
)
from app.utils.utils import cn_now

router = APIRouter(
    prefix="/projects",
    tags=["projects"]
)

@router.get("/statuses", response_model=dict)
def get_project_statuses():
    """获取所有项目状态"""
    return {
        status_name: status_value
        for status_name, status_value in vars(ProjectStatus).items()
        if not status_name.startswith("_")
    }

@router.get("/types", response_model=dict)
def get_project_types():
    """获取所有项目类型"""
    return {
        type_name: type_value
        for type_name, type_value in vars(ProjectType).items()
        if not type_name.startswith("_")
    }

@router.post("", response_model=ProjectPublic)
async def create_project(
    *,
    session: AsyncSessionDep,
    project_in: ProjectCreate,
    current_user: User = Depends(get_current_user_with_permissions([Permission.MANAGE_DATA])),
):
    """创建项目"""
    try:
        project = Project(**project_in.dict())
        session.add(project)
        await session.commit()
        await session.refresh(project)
        return project
    except Exception as e:
        await session.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

@router.get("", response_model=ProjectsPublic)
async def get_projects(
    *,
    session: AsyncSessionDep,
    skip: int = 0,
    limit: int = 100,
    project_number: Optional[str] = None,
    name: Optional[str] = None,
    project_type: Optional[str] = None,
    status: Optional[str] = None,
    customer_id: Optional[UUID] = None,
    manager_id: Optional[UUID] = None,
    quotation_id: Optional[UUID] = None,
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    current_user: User = Depends(get_current_user_with_permissions([Permission.VIEW_DATA])),
):
    """获取项目列表"""
    query = select(Project)
    
    # 应用过滤条件
    if project_number:
        query = query.where(Project.project_number == project_number)
    if name:
        query = query.where(Project.name.contains(name))
    if project_type:
        query = query.where(Project.project_type == project_type)
    if status:
        query = query.where(Project.status == status)
    if customer_id:
        query = query.where(Project.customer_id == customer_id)
    if manager_id:
        query = query.where(Project.manager_id == manager_id)
    if quotation_id:
        query = query.where(Project.quotation_id == quotation_id)
    if start_date:
        query = query.where(Project.created_at >= start_date)
    if end_date:
        query = query.where(Project.created_at <= end_date)

    result = await session.exec(query)
    total = len(result.all())
    
    result = await session.exec(query.offset(skip).limit(limit))
    projects = result.all()
    
    return ProjectsPublic(data=projects, count=total)

@router.get("/{project_id}", response_model=ProjectPublic)
async def get_project(
    project_id: UUID,
    session: AsyncSessionDep,
    current_user: User = Depends(get_current_user_with_permissions([Permission.VIEW_DATA])),
):
    """获取单个项目"""
    project = await session.get(Project, project_id)
    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, 
            detail="Project not found"
        )
    return project

@router.put("/{project_id}", response_model=ProjectPublic)
async def update_project(
    *,
    session: AsyncSessionDep,
    project_id: UUID,
    project_in: ProjectUpdate,
    current_user: User = Depends(get_current_user_with_permissions([Permission.MANAGE_DATA])),
):
    """更新项目"""
    project = await session.get(Project, project_id)
    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, 
            detail="Project not found"
        )
    
    try:
        update_data = project_in.dict(exclude_unset=True)
        for field, value in update_data.items():
            setattr(project, field, value)
        
        project.updated_at = cn_now()
        session.add(project)
        await session.commit()
        await session.refresh(project)
        return project
    except Exception as e:
        await session.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

@router.delete("/{project_id}")
async def delete_project(
    *,
    session: AsyncSessionDep,
    project_id: UUID,
    current_user: User = Depends(get_current_user_with_permissions([Permission.MANAGE_DATA])),
):
    """删除项目"""
    project = await session.get(Project, project_id)
    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, 
            detail="Project not found"
        )
    
    try:
        # 检查项目是否可以删除（例如：是否有关联的模具开发记录等）
        if project.mold_developments or project.mold_modifications or project.trial_moldings:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot delete project with associated records"
            )
        
        await session.delete(project)
        await session.commit()
        return {"message": "Project deleted successfully"}
    except HTTPException as e:
        raise e
    except Exception as e:
        await session.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e)) 