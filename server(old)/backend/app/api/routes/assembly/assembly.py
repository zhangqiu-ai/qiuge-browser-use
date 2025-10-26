from typing import List, Optional
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, status
from sqlmodel import select
from app.api.deps import AsyncSessionDep, get_current_user_with_permissions
from app.models.user import User
from app.models.role.types import Permission
from app.models.assembly.assembly import (
    ProductAssembly,
    ProductAssemblyCreate,
    ProductAssemblyUpdate,
    ProductAssemblyPublic,
    ProductAssembliesPublic
)
from app.utils.utils import cn_now

router = APIRouter(
    prefix="/assemblies",
    tags=["assemblies"]
)

@router.post("", response_model=ProductAssemblyPublic)
async def create_assembly(
    *,
    session: AsyncSessionDep,
    assembly_in: ProductAssemblyCreate,
    current_user: User = Depends(get_current_user_with_permissions([Permission.MANAGE_DATA]))
):
    """创建组装关系"""
    try:
        assembly = ProductAssembly(**assembly_in.dict())
        session.add(assembly)
        await session.commit()
        await session.refresh(assembly)
        return assembly
    except Exception as e:
        await session.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

@router.get("", response_model=ProductAssembliesPublic)
async def get_assemblies(
    *,
    session: AsyncSessionDep,
    skip: int = 0,
    limit: int = 100,
    parent_product_id: Optional[UUID] = None,
    child_product_id: Optional[UUID] = None,
    is_active: Optional[bool] = None,
    current_user: User = Depends(get_current_user_with_permissions([Permission.VIEW_DATA]))
):
    """获取组装关系列表"""
    query = select(ProductAssembly)
    if parent_product_id:
        query = query.where(ProductAssembly.parent_product_id == parent_product_id)
    if child_product_id:
        query = query.where(ProductAssembly.child_product_id == child_product_id)
    if is_active is not None:
        query = query.where(ProductAssembly.is_active == is_active)
    # 获取总数
    count_result = await session.exec(query)
    total = len(count_result.all())
    
    # 获取分页数据
    paginated_result = await session.exec(query.offset(skip).limit(limit))
    assemblies = paginated_result.all()
    return ProductAssembliesPublic(data=assemblies, count=total)

@router.get("/{assembly_id}", response_model=ProductAssemblyPublic)
async def get_assembly(
    assembly_id: UUID,
    session: AsyncSessionDep,
    current_user: User = Depends(get_current_user_with_permissions([Permission.VIEW_DATA]))
):
    """获取单个组装关系"""
    assembly = await session.get(ProductAssembly, assembly_id)
    if not assembly:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Assembly not found")
    return assembly

@router.put("/{assembly_id}", response_model=ProductAssemblyPublic)
async def update_assembly(
    *,
    session: AsyncSessionDep,
    assembly_id: UUID,
    assembly_in: ProductAssemblyUpdate,
    current_user: User = Depends(get_current_user_with_permissions([Permission.MANAGE_DATA]))
):
    """更新组装关系"""
    assembly = await session.get(ProductAssembly, assembly_id)
    if not assembly:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Assembly not found")
    try:
        update_data = assembly_in.dict(exclude_unset=True)
        for field, value in update_data.items():
            setattr(assembly, field, value)
        assembly.updated_at = cn_now()
        session.add(assembly)
        await session.commit()
        await session.refresh(assembly)
        return assembly
    except Exception as e:
        await session.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

@router.delete("/{assembly_id}")
async def delete_assembly(
    *,
    session: AsyncSessionDep,
    assembly_id: UUID,
    current_user: User = Depends(get_current_user_with_permissions([Permission.MANAGE_DATA]))
):
    """删除组装关系（软删除）"""
    assembly = await session.get(ProductAssembly, assembly_id)
    if not assembly:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Assembly not found")
    try:
        assembly.is_deleted = True
        assembly.is_active = False
        assembly.updated_at = cn_now()
        session.add(assembly)
        await session.commit()
        return {"message": "Assembly deleted successfully"}
    except Exception as e:
        await session.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e)) 