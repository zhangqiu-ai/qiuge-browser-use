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
from app.models.position.position import (
    Position,
    PositionCreate,
    PositionUpdate,
    PositionPublic,
    PositionsPublic,
    UserPosition,
    PositionType,
    PositionLevel
)
from app.utils.utils import cn_now

router = APIRouter(
    prefix="/positions",
    tags=["positions"]
)

@router.get("/types", response_model=dict)
def get_position_types():
    """获取所有职务类型"""
    return {
        type_name: type_value
        for type_name, type_value in vars(PositionType).items()
        if not type_name.startswith("_")
    }

@router.get("/levels", response_model=dict)
def get_position_levels():
    """获取所有职务等级"""
    return {
        level_name: level_value
        for level_name, level_value in vars(PositionLevel).items()
        if not level_name.startswith("_")
    }

@router.post("", response_model=PositionPublic)
async def create_position(
    *,
    session: AsyncSessionDep,
    position_in: PositionCreate,
    current_user: User = Depends(get_current_user_with_permissions([Permission.MANAGE_ROLES])),
):
    """创建职务"""
    try:
        position = Position(**position_in.dict())
        session.add(position)
        await session.commit()
        await session.refresh(position)
        return position
    except Exception as e:
        await session.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

@router.get("", response_model=PositionsPublic)
async def get_positions(
    *,
    session: AsyncSessionDep,
    skip: int = 0,
    limit: int = 100,
    name: Optional[str] = None,
    department: Optional[str] = None,
    type_id: Optional[UUID] = None,
    is_active: bool = True,
    current_user: User = Depends(get_current_user_with_permissions([Permission.VIEW_ROLES])),
):
    """获取职务列表"""
    query = select(Position)
    
    # 应用过滤条件
    if name:
        query = query.where(Position.name.contains(name))
    if department:
        query = query.where(Position.department == department)
    if type_id:
        query = query.where(Position.type_id == type_id)
    query = query.where(Position.is_active == is_active)

    result = await session.exec(query)
    total = len(result.all())
    
    result = await session.exec(query.offset(skip).limit(limit))
    positions = result.all()
    
    return PositionsPublic(data=positions, count=total)

@router.get("/{position_id}", response_model=PositionPublic)
async def get_position(
    position_id: UUID,
    session: AsyncSessionDep,
    current_user: User = Depends(get_current_user_with_permissions([Permission.VIEW_ROLES])),
):
    """获取单个职务"""
    position = await session.get(Position, position_id)
    if not position:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, 
            detail="Position not found"
        )
    return position

@router.put("/{position_id}", response_model=PositionPublic)
async def update_position(
    *,
    session: AsyncSessionDep,
    position_id: UUID,
    position_in: PositionUpdate,
    current_user: User = Depends(get_current_user_with_permissions([Permission.MANAGE_ROLES])),
):
    """更新职务"""
    position = await session.get(Position, position_id)
    if not position:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, 
            detail="Position not found"
        )
    
    try:
        update_data = position_in.dict(exclude_unset=True)
        for field, value in update_data.items():
            setattr(position, field, value)
        
        position.updated_at = cn_now()
        session.add(position)
        await session.commit()
        await session.refresh(position)
        return position
    except Exception as e:
        await session.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

@router.delete("/{position_id}")
async def delete_position(
    *,
    session: AsyncSessionDep,
    position_id: UUID,
    current_user: User = Depends(get_current_user_with_permissions([Permission.MANAGE_ROLES])),
):
    """删除职务"""
    position = await session.get(Position, position_id)
    if not position:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, 
            detail="Position not found"
        )
    
    try:
        # 软删除
        position.is_active = False
        position.updated_at = cn_now()
        session.add(position)
        await session.commit()
        return {"message": "Position deleted successfully"}
    except Exception as e:
        await session.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

@router.post("/{position_id}/users/{user_id}")
async def assign_user_to_position(
    *,
    session: AsyncSessionDep,
    position_id: UUID,
    user_id: UUID,
    level: str,
    is_primary: bool = False,
    notes: Optional[str] = None,
    current_user: User = Depends(get_current_user_with_permissions([Permission.MANAGE_ROLES])),
):
    """分配用户到职务"""
    # 验证职务等级是否有效
    if level not in vars(PositionLevel):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid position level"
        )
    
    try:
        # 检查是否已存在分配记录
        existing = await session.exec(
            select(UserPosition).where(
                UserPosition.position_id == position_id,
                UserPosition.user_id == user_id,
                UserPosition.end_date == None  # 只检查未结束的分配
            )
        )
        existing = existing.first()
        
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="User is already assigned to this position"
            )
        
        # 如果是主要职务，需要将其他主要职务设置为非主要
        if is_primary:
            primary_positions = await session.exec(
                select(UserPosition).where(
                    UserPosition.user_id == user_id,
                    UserPosition.is_primary == True,
                    UserPosition.end_date == None
                )
            )
            for pos in primary_positions:
                pos.is_primary = False
                session.add(pos)
        
        # 创建新的分配记录
        user_position = UserPosition(
            position_id=position_id,
            user_id=user_id,
            level=level,
            is_primary=is_primary,
            notes=notes
        )
        session.add(user_position)
        await session.commit()
        return {"message": "User assigned to position successfully"}
    except Exception as e:
        await session.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

@router.put("/{position_id}/users/{user_id}")
async def update_user_position(
    *,
    session: AsyncSessionDep,
    position_id: UUID,
    user_id: UUID,
    level: Optional[str] = None,
    is_primary: Optional[bool] = None,
    notes: Optional[str] = None,
    end_date: Optional[datetime] = None,
    current_user: User = Depends(get_current_user_with_permissions([Permission.MANAGE_ROLES])),
):
    """更新用户职务信息"""
    # 验证职务等级是否有效
    if level and level not in vars(PositionLevel):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid position level"
        )
    
    try:
        # 获取当前分配记录
        user_position = await session.exec(
            select(UserPosition).where(
                UserPosition.position_id == position_id,
                UserPosition.user_id == user_id,
                UserPosition.end_date == None
            )
        )
        user_position = user_position.first()
        
        if not user_position:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User position assignment not found"
            )
        
        # 如果设置为主要职务，需要将其他主要职务设置为非主要
        if is_primary:
            primary_positions = await session.exec(
                select(UserPosition).where(
                    UserPosition.user_id == user_id,
                    UserPosition.is_primary == True,
                    UserPosition.end_date == None,
                    UserPosition.id != user_position.id
                )
            )
            for pos in primary_positions:
                pos.is_primary = False
                session.add(pos)
        
        # 更新分配记录
        if level:
            user_position.level = level
        if is_primary is not None:
            user_position.is_primary = is_primary
        if notes:
            user_position.notes = notes
        if end_date:
            user_position.end_date = end_date
        
        user_position.updated_at = cn_now()
        session.add(user_position)
        await session.commit()
        return {"message": "User position updated successfully"}
    except Exception as e:
        await session.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

@router.delete("/{position_id}/users/{user_id}")
async def remove_user_from_position(
    *,
    session: AsyncSessionDep,
    position_id: UUID,
    user_id: UUID,
    current_user: User = Depends(get_current_user_with_permissions([Permission.MANAGE_ROLES])),
):
    """移除用户的职务分配"""
    try:
        # 获取当前分配记录
        user_position = await session.exec(
            select(UserPosition).where(
                UserPosition.position_id == position_id,
                UserPosition.user_id == user_id,
                UserPosition.end_date == None
            )
        )
        user_position = user_position.first()
        
        if not user_position:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User position assignment not found"
            )
        
        # 设置结束日期而不是删除记录
        user_position.end_date = cn_now()
        user_position.updated_at = cn_now()
        session.add(user_position)
        await session.commit()
        return {"message": "User removed from position successfully"}
    except Exception as e:
        await session.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e)) 