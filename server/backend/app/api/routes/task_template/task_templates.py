from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlmodel import select, func, and_, or_

from app.api.deps import AsyncSessionDep, get_current_user_with_permissions
from app.models.user import User
from app.models.role.types import Permission
from app.models.task_template import (
    TaskTemplate,
    TaskTemplateCreate,
    TaskTemplateUpdate,
    TaskTemplatePublic,
    TaskTemplatesPublic,
    TaskTemplateQuery,
    RestoreDefaultTemplatesRequest,
    DEFAULT_JOB_TASK_TEMPLATES,
    ModuleType,
    TemplateCategory,
)
from app.utils.utils import cn_now

router = APIRouter(prefix="/task-templates", tags=["task-templates"])


@router.get("/", response_model=TaskTemplatesPublic)
async def get_task_templates(
    *,
    session: AsyncSessionDep,
    current_user: User = Depends(get_current_user_with_permissions([Permission.READ_TASK_TEMPLATE])),
    params: TaskTemplateQuery = Depends(),
):
    """获取任务模板列表"""
    
    # 构建查询条件
    conditions = [TaskTemplate.is_active == True]
    
    if params.category:
        conditions.append(TaskTemplate.category == params.category)
    
    if params.module_type:
        conditions.append(TaskTemplate.module_type == params.module_type)
    
    if params.is_system is not None:
        conditions.append(TaskTemplate.is_system == params.is_system)
    
    if params.search:
        search_condition = or_(
            TaskTemplate.name.ilike(f"%{params.search}%"),
            TaskTemplate.description.ilike(f"%{params.search}%"),
        )
        conditions.append(search_condition)
    
    # 查询总数
    count_statement = select(func.count(TaskTemplate.id)).where(and_(*conditions))
    count_result = await session.exec(count_statement)
    total_count = count_result.one()
    
    # 查询数据
    statement = (
        select(TaskTemplate)
        .where(and_(*conditions))
        .order_by(TaskTemplate.is_system.desc(), TaskTemplate.created_at.desc())
        .offset((params.page - 1) * params.size)
        .limit(params.size)
    )
    
    result = await session.exec(statement)
    templates = result.all()
    
    return TaskTemplatesPublic(data=templates, count=total_count)


@router.get("/{template_id}", response_model=TaskTemplatePublic)
async def get_task_template(
    *,
    session: AsyncSessionDep,
    current_user: User = Depends(get_current_user_with_permissions([Permission.READ_TASK_TEMPLATE])),
    template_id: UUID,
):
    """获取单个任务模板"""
    
    statement = select(TaskTemplate).where(TaskTemplate.id == template_id)
    result = await session.exec(statement)
    template = result.first()
    
    if not template:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="任务模板不存在"
        )
    
    return template


@router.post("/", response_model=TaskTemplatePublic)
async def create_task_template(
    *,
    session: AsyncSessionDep,
    current_user: User = Depends(get_current_user_with_permissions([Permission.WRITE_TASK_TEMPLATE])),
    template_in: TaskTemplateCreate,
):
    """创建任务模板"""
    
    # 检查模板名称是否已存在
    statement = select(TaskTemplate).where(
        and_(
            TaskTemplate.name == template_in.name,
            TaskTemplate.module_type == template_in.module_type,
            TaskTemplate.is_active == True,
        )
    )
    result = await session.exec(statement)
    existing_template = result.first()
    
    if existing_template:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="相同名称的模板已存在"
        )
    
    # 创建模板
    template = TaskTemplate.model_validate(
        template_in,
        update={
            "created_by_id": current_user.id,
            "is_system": False,  # 用户创建的模板不能是系统模板
        }
    )
    
    session.add(template)
    await session.commit()
    await session.refresh(template)
    
    return template


@router.put("/{template_id}", response_model=TaskTemplatePublic)
async def update_task_template(
    *,
    session: AsyncSessionDep,
    current_user: User = Depends(get_current_user_with_permissions([Permission.WRITE_TASK_TEMPLATE])),
    template_id: UUID,
    template_in: TaskTemplateUpdate,
):
    """更新任务模板"""
    
    statement = select(TaskTemplate).where(TaskTemplate.id == template_id)
    result = await session.exec(statement)
    template = result.first()
    
    if not template:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="任务模板不存在"
        )
    
    # 检查权限：只有创建者或超级用户可以编辑
    # 对于系统模板，只允许超级用户编辑
    if template.is_system and not current_user.is_superuser:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="只有超级管理员可以编辑系统模板"
        )
    
    if not template.is_system and template.created_by_id != current_user.id and not current_user.is_superuser:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="只能编辑自己创建的模板"
        )
    
    # 如果更新名称，检查是否重复
    if template_in.name and template_in.name != template.name:
        statement = select(TaskTemplate).where(
            and_(
                TaskTemplate.name == template_in.name,
                TaskTemplate.module_type == template.module_type,
                TaskTemplate.id != template_id,
                TaskTemplate.is_active == True,
            )
        )
        result = await session.exec(statement)
        existing_template = result.first()
        
        if existing_template:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="相同名称的模板已存在"
            )
    
    # 更新模板
    template_data = template_in.model_dump(exclude_unset=True)
    template_data["updated_at"] = cn_now()
    
    for key, value in template_data.items():
        setattr(template, key, value)
    
    session.add(template)
    await session.commit()
    await session.refresh(template)
    
    return template


@router.delete("/{template_id}")
async def delete_task_template(
    *,
    session: AsyncSessionDep,
    current_user: User = Depends(get_current_user_with_permissions([Permission.DELETE_TASK_TEMPLATE])),
    template_id: UUID,
):
    """删除任务模板（软删除）"""
    
    statement = select(TaskTemplate).where(TaskTemplate.id == template_id)
    result = await session.exec(statement)
    template = result.first()
    
    if not template:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="任务模板不存在"
        )
    
    # 检查权限：只有创建者或超级用户可以删除
    # 对于系统模板，只允许超级用户删除
    if template.is_system and not current_user.is_superuser:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="只有超级管理员可以删除系统模板"
        )
    
    if not template.is_system and template.created_by_id != current_user.id and not current_user.is_superuser:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="只能删除自己创建的模板"
        )
    
    # 软删除
    template.is_active = False
    template.updated_at = cn_now()
    
    session.add(template)
    await session.commit()
    
    return {"message": "模板删除成功"}


@router.post("/{template_id}/copy", response_model=TaskTemplatePublic)
async def copy_task_template(
    *,
    session: AsyncSessionDep,
    current_user: User = Depends(get_current_user_with_permissions([Permission.WRITE_TASK_TEMPLATE])),
    template_id: UUID,
    name: str = Query(..., description="新模板名称"),
):
    """复制任务模板"""
    
    statement = select(TaskTemplate).where(TaskTemplate.id == template_id)
    result = await session.exec(statement)
    template = result.first()
    
    if not template:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="任务模板不存在"
        )
    
    # 检查新名称是否已存在
    statement = select(TaskTemplate).where(
        and_(
            TaskTemplate.name == name,
            TaskTemplate.module_type == template.module_type,
            TaskTemplate.is_active == True,
        )
    )
    result = await session.exec(statement)
    existing_template = result.first()
    
    if existing_template:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="相同名称的模板已存在"
        )
    
    # 创建复制的模板
    new_template = TaskTemplate(
        name=name,
        description=f"复制自: {template.name}",
        category=template.category,
        module_type=template.module_type,
        template_data=template.template_data.copy(),
        is_system=False,  # 复制的模板不是系统模板
        created_by_id=current_user.id,
    )
    
    session.add(new_template)
    await session.commit()
    await session.refresh(new_template)
    
    return new_template


@router.post("/restore-defaults")
async def restore_default_templates(
    *,
    session: AsyncSessionDep,
    current_user: User = Depends(get_current_user_with_permissions([Permission.ADMIN_TASK_TEMPLATE])),
    request: RestoreDefaultTemplatesRequest,
):
    """恢复默认模板"""
    
    if not request.confirm:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="请确认恢复操作"
        )
    
    if request.module_type != ModuleType.JOB_TASK:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="暂时只支持工作任务模板的恢复"
        )
    
    # 清除现有的系统模板
    statement = select(TaskTemplate).where(
        and_(
            TaskTemplate.module_type == request.module_type,
            TaskTemplate.is_system == True,
        )
    )
    result = await session.exec(statement)
    existing_system_templates = result.all()
    
    for template in existing_system_templates:
        template.is_active = False
        template.updated_at = cn_now()
        session.add(template)
    
    # 创建新的默认模板
    created_count = 0
    for template_data in DEFAULT_JOB_TASK_TEMPLATES:
        new_template = TaskTemplate(
            **template_data,
            created_by_id=current_user.id,
        )
        session.add(new_template)
        created_count += 1
    
    await session.commit()
    
    return {
        "message": f"恢复成功，已创建 {created_count} 个默认模板",
        "created_count": created_count
    }


@router.get("/categories/list")
async def get_template_categories():
    """获取模板分类列表"""
    return {
        "categories": [
            {"key": TemplateCategory.MOLD_DESIGN, "label": "模具设计"},
            {"key": TemplateCategory.PRODUCT_DESIGN, "label": "产品设计"},
            {"key": TemplateCategory.PROJECT_MANAGEMENT, "label": "项目管理"},
            {"key": TemplateCategory.QUALITY_CONTROL, "label": "质量控制"},
        ]
    }


@router.get("/module-types/list")
async def get_module_types():
    """获取模块类型列表"""
    return {
        "module_types": [
            {"key": ModuleType.JOB_TASK, "label": "工作任务"},
            {"key": ModuleType.PROJECT, "label": "项目"},
            {"key": ModuleType.MOLD, "label": "模具"},
            {"key": ModuleType.PRODUCT, "label": "产品"},
        ]
    }