import uuid
from typing import Any, Optional, List
from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import col, delete, func, select, and_, or_
from sqlmodel.ext.asyncio.session import AsyncSession

from app.api import deps
from app.models.supplier.supplier import (
    Supplier,
    SupplierCreate,
    SupplierUpdate,
    SupplierPublic,
    SuppliersPublic,
)
from app.models import User
from app.my_logger import log

router = APIRouter(prefix="/suppliers", tags=["suppliers"])


@router.get("/", response_model=SuppliersPublic)
async def read_suppliers(
    session: AsyncSession = Depends(deps.get_session),
    current_user: User = Depends(deps.get_current_user),
    skip: int = 0,
    limit: int = 100,
    search: Optional[str] = None,
    is_active: bool = True,
) -> Any:
    """
    获取供应商列表。
    支持搜索和过滤功能。
    """
    try:
        # 构建基础查询
        statement = select(Supplier)
        
        conditions = []
        
        # 活跃状态过滤
        # if is_active is not None:
        #     conditions.append(Supplier.is_active == is_active)
        
        # 文本搜索
        if search:
            search_conditions = [
                Supplier.name.ilike(f"%{search}%"),
                Supplier.contact_name.ilike(f"%{search}%"),
            ]
            conditions.append(or_(*search_conditions))
        
        # 应用所有条件
        if conditions:
            statement = statement.where(and_(*conditions))
        
        # 排序
        statement = statement.order_by(Supplier.name)
        
        # 计算总数
        count_statement = select(func.count()).select_from(statement.subquery())
        count_result = await session.exec(count_statement)
        count = count_result.one()
        
        # 分页
        statement = statement.offset(skip).limit(limit)
        
        # 执行查询
        result = await session.exec(statement)
        suppliers = result.all()
        
        log.info(f"用户 {current_user.email} 查询供应商列表，返回 {len(suppliers)} 条记录，总计 {count} 条")
        
        return SuppliersPublic(data=suppliers, count=count)
        
    except Exception as e:
        log.error(f"查询供应商列表失败: {str(e)}")
        raise HTTPException(status_code=500, detail="查询供应商列表失败")


@router.get("/simple", response_model=List[SupplierPublic])
async def read_suppliers_simple(
    session: AsyncSession = Depends(deps.get_session),
    current_user: User = Depends(deps.get_current_user),
) -> Any:
    """
    获取简化的供应商列表，用于下拉选择。
    """
    try:
        statement = select(Supplier).where(Supplier.is_active == True).order_by(Supplier.name)
        result = await session.exec(statement)
        suppliers = result.all()
        
        return suppliers
        
    except Exception as e:
        log.error(f"获取供应商列表失败: {str(e)}")
        raise HTTPException(status_code=500, detail="获取供应商列表失败")


@router.get("/{supplier_id}", response_model=SupplierPublic)
async def read_supplier(
    supplier_id: uuid.UUID,
    session: AsyncSession = Depends(deps.get_session),
    current_user: User = Depends(deps.get_current_user),
) -> Any:
    """
    根据ID获取供应商详情。
    """
    try:
        statement = select(Supplier).where(Supplier.id == supplier_id)
        result = await session.exec(statement)
        supplier = result.first()
        
        if not supplier:
            log.warning(f"用户 {current_user.email} 尝试访问不存在的供应商: {supplier_id}")
            raise HTTPException(status_code=404, detail="供应商不存在")
        
        log.info(f"用户 {current_user.email} 查询供应商详情: {supplier.name}")
        return supplier
        
    except HTTPException:
        raise
    except Exception as e:
        log.error(f"查询供应商详情失败: {str(e)}")
        raise HTTPException(status_code=500, detail="查询供应商详情失败")


@router.post("/", response_model=SupplierPublic)
async def create_supplier(
    supplier_in: SupplierCreate,
    session: AsyncSession = Depends(deps.get_session),
    current_user: User = Depends(deps.get_current_user),
) -> Any:
    """
    创建新供应商。
    """
    try:
        # 检查供应商名称是否已存在
        existing_supplier = await session.exec(
            select(Supplier).where(Supplier.name == supplier_in.name)
        )
        if existing_supplier.first():
            raise HTTPException(status_code=400, detail="供应商名称已存在")
        
        # 创建供应商对象
        supplier_data = supplier_in.model_dump(exclude_unset=True)
        supplier = Supplier(**supplier_data)
        session.add(supplier)
        await session.commit()
        await session.refresh(supplier)
        
        log.info(f"用户 {current_user.email} 创建供应商: {supplier.name}")
        return supplier
        
    except HTTPException:
        raise
    except Exception as e:
        log.error(f"创建供应商失败: {str(e)}")
        await session.rollback()
        raise HTTPException(status_code=500, detail=f"创建供应商失败: {str(e)}")


@router.put("/{supplier_id}", response_model=SupplierPublic)
async def update_supplier(
    supplier_id: uuid.UUID,
    supplier_in: SupplierUpdate,
    session: AsyncSession = Depends(deps.get_session),
    current_user: User = Depends(deps.get_current_user),
) -> Any:
    """
    更新供应商信息。
    """
    try:
        # 查找现有供应商
        statement = select(Supplier).where(Supplier.id == supplier_id)
        result = await session.exec(statement)
        supplier = result.first()
        
        if not supplier:
            log.warning(f"用户 {current_user.email} 尝试更新不存在的供应商: {supplier_id}")
            raise HTTPException(status_code=404, detail="供应商不存在")
        
        # 更新字段
        update_data = supplier_in.model_dump(exclude_unset=True)
        if update_data:
            for field, value in update_data.items():
                setattr(supplier, field, value)
        
        session.add(supplier)
        await session.commit()
        await session.refresh(supplier)
        
        log.info(f"用户 {current_user.email} 更新供应商: {supplier.name}")
        return supplier
        
    except HTTPException:
        raise
    except Exception as e:
        log.error(f"更新供应商失败: {str(e)}")
        await session.rollback()
        raise HTTPException(status_code=500, detail="更新供应商失败")


@router.delete("/{supplier_id}")
async def delete_supplier(
    supplier_id: uuid.UUID,
    session: AsyncSession = Depends(deps.get_session),
    current_user: User = Depends(deps.get_current_user),
) -> Any:
    """
    删除供应商。
    """
    try:
        # 查找供应商
        statement = select(Supplier).where(Supplier.id == supplier_id)
        result = await session.exec(statement)
        supplier = result.first()
        
        if not supplier:
            log.warning(f"用户 {current_user.email} 尝试删除不存在的供应商: {supplier_id}")
            raise HTTPException(status_code=404, detail="供应商不存在")
        
        # 执行删除
        await session.delete(supplier)
        await session.commit()
        
        log.info(f"用户 {current_user.email} 删除供应商: {supplier.name}")
        return {"message": "供应商删除成功"}
        
    except HTTPException:
        raise
    except Exception as e:
        log.error(f"删除供应商失败: {str(e)}")
        await session.rollback()
        raise HTTPException(status_code=500, detail="删除供应商失败") 