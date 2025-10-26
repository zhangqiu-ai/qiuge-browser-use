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
from app.models.product.product import (
    Product,
    ProductCreate,
    ProductUpdate,
    ProductPublic,
    ProductsPublic,
    ProductStatus
)
from app.utils.utils import cn_now

router = APIRouter(
    prefix="/products",
    tags=["products"]
)

@router.get("/statuses", response_model=dict)
def get_product_statuses():
    """获取所有产品状态"""
    return {
        status_name: status_value
        for status_name, status_value in vars(ProductStatus).items()
        if not status_name.startswith("_")
    }

@router.post("", response_model=ProductPublic)
async def create_product(
    *,
    session: AsyncSessionDep,
    product_in: ProductCreate,
    current_user: User = Depends(get_current_user_with_permissions([Permission.MANAGE_DATA])),
):
    """创建产品"""
    try:
        product = Product(**product_in.dict())
        session.add(product)
        await session.commit()
        await session.refresh(product)
        return product
    except Exception as e:
        await session.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

@router.get("", response_model=ProductsPublic)
async def get_products(
    *,
    session: AsyncSessionDep,
    skip: int = 0,
    limit: int = 100,
    product_number: Optional[str] = None,
    product_name: Optional[str] = None,
    product_type: Optional[str] = None,
    customer_id: Optional[UUID] = None,
    quotation_id: Optional[UUID] = None,
    mold_id: Optional[UUID] = None,
    plastic_id: Optional[UUID] = None,
    status: Optional[str] = None,
    is_active: bool = True,
    current_user: User = Depends(get_current_user_with_permissions([Permission.VIEW_DATA])),
):
    """获取产品列表"""
    query = select(Product)
    
    # 应用过滤条件
    if product_number:
        query = query.where(Product.product_number == product_number)
    if product_name:
        query = query.where(Product.product_name.contains(product_name))
    if product_type:
        query = query.where(Product.product_type == product_type)
    if customer_id:
        query = query.where(Product.customer_id == customer_id)
    if quotation_id:
        query = query.where(Product.quotation_id == quotation_id)
    if mold_id:
        query = query.where(Product.mold_id == mold_id)
    if plastic_id:
        query = query.where(Product.plastic_id == plastic_id)
    if status:
        query = query.where(Product.status == status)
    query = query.where(Product.is_active == is_active)

    # 获取总数
    count_result = await session.exec(query)
    total = len(count_result.all())
    
    # 获取分页数据
    paginated_result = await session.exec(query.offset(skip).limit(limit))
    products = paginated_result.all()
    
    return ProductsPublic(data=products, count=total)

@router.get("/{product_id}", response_model=ProductPublic)
async def get_product(
    product_id: UUID,
    session: AsyncSessionDep,
    current_user: User = Depends(get_current_user_with_permissions([Permission.VIEW_DATA])),
):
    """获取单个产品"""
    product = await session.get(Product, product_id)
    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, 
            detail="Product not found"
        )
    return product

@router.put("/{product_id}", response_model=ProductPublic)
async def update_product(
    *,
    session: AsyncSessionDep,
    product_id: UUID,
    product_in: ProductUpdate,
    current_user: User = Depends(get_current_user_with_permissions([Permission.MANAGE_DATA])),
):
    """更新产品"""
    product = await session.get(Product, product_id)
    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, 
            detail="Product not found"
        )
    
    try:
        update_data = product_in.dict(exclude_unset=True)
        for field, value in update_data.items():
            setattr(product, field, value)
        
        product.updated_at = cn_now()
        session.add(product)
        await session.commit()
        await session.refresh(product)
        return product
    except Exception as e:
        await session.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

@router.delete("/{product_id}")
async def delete_product(
    *,
    session: AsyncSessionDep,
    product_id: UUID,
    current_user: User = Depends(get_current_user_with_permissions([Permission.MANAGE_DATA])),
):
    """删除产品"""
    product = await session.get(Product, product_id)
    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, 
            detail="Product not found"
        )
    
    try:
        # 级联删除：清理相关引用
        # 1. 清理项目中的product_ids
        from app.models.project.project import Project
        projects_result = await session.exec(select(Project).where(Project.product_ids.is_not(None)))
        projects = projects_result.all()
        for project in projects:
            if project.product_ids and str(product_id) in project.product_ids:
                project.product_ids = [pid for pid in project.product_ids if pid != str(product_id)]
                if not project.product_ids:  # 如果列表为空，设置为None
                    project.product_ids = None
                session.add(project)
        
        # 2. 清理组装关系
        from app.models.assembly.assembly import ProductAssembly
        assemblies_result = await session.exec(
            select(ProductAssembly).where(
                (ProductAssembly.parent_product_id == product_id) | 
                (ProductAssembly.child_product_id == product_id)
            )
        )
        assemblies = assemblies_result.all()
        for assembly in assemblies:
            await session.delete(assembly)
        
        # 3. 删除产品本身
        await session.delete(product)
        await session.commit()
        return {"message": "Product deleted successfully"}
    except Exception as e:
        await session.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e)) 