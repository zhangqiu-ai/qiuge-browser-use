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
from app.models.plastic.plastic import (
    Plastic,
    PlasticCreate,
    PlasticUpdate,
    PlasticPublic,
    PlasticsPublic,
)
from app.utils.utils import cn_now

router = APIRouter(
    prefix="/plastics",
    tags=["plastics"]
)

@router.post("", response_model=PlasticPublic)
async def create_plastic(
    *,
    session: AsyncSessionDep,
    plastic_in: PlasticCreate,
    current_user: User = Depends(get_current_user_with_permissions([Permission.MANAGE_DATA])),
):
    """创建塑料材料记录"""
    try:
        plastic = Plastic(**plastic_in.dict())
        session.add(plastic)
        await session.commit()
        await session.refresh(plastic)
        return plastic
    except Exception as e:
        await session.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

@router.get("", response_model=PlasticsPublic)
async def get_plastics(
    *,
    session: AsyncSessionDep,
    skip: int = 0,
    limit: int = 100,
    material_code: Optional[str] = None,
    material_name: Optional[str] = None,
    plastic_type: Optional[str] = None,
    supplier_id: Optional[UUID] = None,
    status: Optional[str] = None,
    is_active: bool = True,
    current_user: User = Depends(get_current_user_with_permissions([Permission.VIEW_DATA])),
):
    """获取塑料材料列表"""
    query = select(Plastic)
    
    # 应用过滤条件
    if material_code:
        query = query.where(Plastic.material_code == material_code)
    if material_name:
        query = query.where(Plastic.material_name.contains(material_name))
    if plastic_type:
        query = query.where(Plastic.plastic_type == plastic_type)
    if supplier_id:
        query = query.where(Plastic.supplier_id == supplier_id)
    if status:
        query = query.where(Plastic.status == status)
    query = query.where(Plastic.is_active == is_active)

    result = await session.exec(query)
    total = len(result.all())
    
    result = await session.exec(query.offset(skip).limit(limit))
    plastics = result.all()
    
    return PlasticsPublic(data=plastics, count=total)

@router.get("/{plastic_id}", response_model=PlasticPublic)
async def get_plastic(
    plastic_id: UUID,
    session: AsyncSessionDep,
    current_user: User = Depends(get_current_user_with_permissions([Permission.VIEW_DATA])),
):
    """获取单个塑料材料记录"""
    plastic = await session.get(Plastic, plastic_id)
    if not plastic:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, 
            detail="Plastic material not found"
        )
    return plastic

@router.put("/{plastic_id}", response_model=PlasticPublic)
async def update_plastic(
    *,
    session: AsyncSessionDep,
    plastic_id: UUID,
    plastic_in: PlasticUpdate,
    current_user: User = Depends(get_current_user_with_permissions([Permission.MANAGE_DATA])),
):
    """更新塑料材料记录"""
    plastic = await session.get(Plastic, plastic_id)
    if not plastic:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, 
            detail="Plastic material not found"
        )
    
    try:
        update_data = plastic_in.dict(exclude_unset=True)
        for field, value in update_data.items():
            setattr(plastic, field, value)
        
        plastic.updated_at = cn_now()
        session.add(plastic)
        await session.commit()
        await session.refresh(plastic)
        return plastic
    except Exception as e:
        await session.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

@router.delete("/{plastic_id}")
async def delete_plastic(
    *,
    session: AsyncSessionDep,
    plastic_id: UUID,
    current_user: User = Depends(get_current_user_with_permissions([Permission.MANAGE_DATA])),
):
    """删除塑料材料记录"""
    plastic = await session.get(Plastic, plastic_id)
    if not plastic:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, 
            detail="Plastic material not found"
        )
    
    try:
        # 软删除
        plastic.is_active = False
        plastic.updated_at = cn_now()
        session.add(plastic)
        await session.commit()
        return {"message": "Plastic material deleted successfully"}
    except Exception as e:
        await session.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e)) 