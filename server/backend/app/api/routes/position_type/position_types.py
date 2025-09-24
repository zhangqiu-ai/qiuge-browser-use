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
from app.models.position.position_type import (
    PositionType,
    PositionTypeCreate,
    PositionTypeUpdate,
    PositionTypePublic,
    PositionTypesPublic,
    PositionTypeWithChildren,
    DEFAULT_POSITION_TYPES
)
from app.utils.utils import cn_now

router = APIRouter(
    prefix="/position-types",
    tags=["position-types"]
)

@router.post("", response_model=PositionTypePublic)
async def create_position_type(
    *,
    session: AsyncSessionDep,
    position_type_in: PositionTypeCreate,
    current_user: User = Depends(get_current_user_with_permissions([Permission.MANAGE_ROLES])),
):
    """创建职务类型"""
    try:
        position_type = PositionType(**position_type_in.dict())
        session.add(position_type)
        await session.commit()
        await session.refresh(position_type)
        return position_type
    except Exception as e:
        await session.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

@router.get("", response_model=PositionTypesPublic)
async def get_position_types(
    *,
    session: AsyncSessionDep,
    skip: int = 0,
    limit: int = 100,
    code: Optional[str] = None,
    name: Optional[str] = None,
    category: Optional[str] = None,
    is_system: Optional[bool] = None,
    is_active: bool = True,
    parent_id: Optional[UUID] = None,
    current_user: User = Depends(get_current_user_with_permissions([Permission.VIEW_ROLES])),
):
    """获取职务类型列表"""
    query = select(PositionType)
    
    # 应用过滤条件
    if code:
        query = query.where(PositionType.code == code)
    if name:
        query = query.where(PositionType.name.contains(name))
    if category:
        query = query.where(PositionType.category == category)
    if is_system is not None:
        query = query.where(PositionType.is_system == is_system)
    query = query.where(PositionType.is_active == is_active)
    if parent_id:
        query = query.where(PositionType.parent_id == parent_id)
    else:
        # 如果没有指定parent_id，则获取顶级职务类型
        query = query.where(PositionType.parent_id == None)

    # 按排序号排序
    query = query.order_by(PositionType.sort_order)

    # 先获取总数
    count_result = await session.exec(query)
    total = len(count_result.all())
    
    # 再获取分页数据
    paged_result = await session.exec(query.offset(skip).limit(limit))
    position_types = paged_result.all()
    
    return PositionTypesPublic(data=position_types, count=total)

@router.get("/{position_type_id}", response_model=PositionTypePublic)
async def get_position_type(
    position_type_id: UUID,
    session: AsyncSessionDep,
    current_user: User = Depends(get_current_user_with_permissions([Permission.VIEW_ROLES])),
):
    """获取单个职务类型"""
    position_type = await session.get(PositionType, position_type_id)
    if not position_type:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, 
            detail="Position type not found"
        )
    return position_type

@router.put("/{position_type_id}", response_model=PositionTypePublic)
async def update_position_type(
    *,
    session: AsyncSessionDep,
    position_type_id: UUID,
    position_type_in: PositionTypeUpdate,
    current_user: User = Depends(get_current_user_with_permissions([Permission.MANAGE_ROLES])),
):
    """更新职务类型"""
    position_type = await session.get(PositionType, position_type_id)
    if not position_type:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, 
            detail="Position type not found"
        )
    
    # 不允许修改系统预设的职务类型
    if position_type.is_system:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot modify system position type"
        )
    
    try:
        update_data = position_type_in.dict(exclude_unset=True)
        for field, value in update_data.items():
            setattr(position_type, field, value)
        
        position_type.updated_at = cn_now()
        session.add(position_type)
        await session.commit()
        await session.refresh(position_type)
        return position_type
    except Exception as e:
        await session.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

@router.delete("/{position_type_id}")
async def delete_position_type(
    *,
    session: AsyncSessionDep,
    position_type_id: UUID,
    current_user: User = Depends(get_current_user_with_permissions([Permission.MANAGE_ROLES])),
):
    """删除职务类型"""
    position_type = await session.get(PositionType, position_type_id)
    if not position_type:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, 
            detail="Position type not found"
        )
    
    # 不允许删除系统预设的职务类型
    if position_type.is_system:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot delete system position type"
        )
    
    try:
        # 软删除
        position_type.is_active = False
        position_type.updated_at = cn_now()
        session.add(position_type)
        await session.commit()
        return {"message": "Position type deleted successfully"}
    except Exception as e:
        await session.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

@router.post("/initialize")
async def initialize_position_types(
    session: AsyncSessionDep,
    current_user: User = Depends(get_current_user_with_permissions([Permission.MANAGE_ROLES])),
):
    """初始化系统预设的职务类型"""
    try:
        for position_type_data in DEFAULT_POSITION_TYPES:
            # 检查是否已存在
            existing = await session.exec(
                select(PositionType).where(PositionType.code == position_type_data["code"])
            )
            existing = existing.first()
            
            if not existing:
                position_type = PositionType(**position_type_data)
                session.add(position_type)
        
        await session.commit()
        return {"message": "Position types initialized successfully"}
    except Exception as e:
        await session.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

@router.get("/hierarchy", response_model=List[PositionTypeWithChildren])
async def get_position_types_with_hierarchy(
    session: AsyncSessionDep,
    current_user: User = Depends(get_current_user_with_permissions([Permission.VIEW_ROLES])),
):
    """获取带有层级关系的职务类型"""
    try:
        # 获取所有激活的顶级职务类型
        query = select(PositionType).where(
            PositionType.is_active == True,
            PositionType.parent_id == None
        ).order_by(PositionType.sort_order)
        
        result = await session.exec(query)
        top_level_types = result.all()
        
        # 手动构建层级结构
        async def build_hierarchy(position_type: PositionType) -> PositionTypeWithChildren:
            # 获取子类型
            children_query = select(PositionType).where(
                PositionType.parent_id == position_type.id,
                PositionType.is_active == True
            ).order_by(PositionType.sort_order)
            
            children_result = await session.exec(children_query)
            children = children_result.all()
            
            # 递归构建子层级
            children_data = []
            for child in children:
                child_hierarchy = await build_hierarchy(child)
                children_data.append(child_hierarchy)
            
            return PositionTypeWithChildren(
                id=position_type.id,
                code=position_type.code,
                name=position_type.name,
                category=position_type.category,
                description=position_type.description,
                is_system=position_type.is_system,
                is_active=position_type.is_active,
                sort_order=position_type.sort_order,
                parent_id=position_type.parent_id,
                attributes=position_type.attributes,
                children=children_data
            )
        
        hierarchy = []
        for position_type in top_level_types:
            hierarchy_item = await build_hierarchy(position_type)
            hierarchy.append(hierarchy_item)
        
        return hierarchy
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e)) 