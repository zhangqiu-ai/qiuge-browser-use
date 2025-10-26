from typing import List, Optional
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlmodel import select
from datetime import datetime
from sqlalchemy import func

from app.api.deps import (
    AsyncSessionDep,
    CurrentUser,
    get_current_user_with_permissions
)
from app.models.user import User
from app.models.role.types import Permission
from app.models.quotation.quotation import (
    Quotation,
    QuotationCreate,
    QuotationUpdate,
    QuotationPublic,
    QuotationsPublic,
    QuotationStatus,
)
from app.utils.utils import cn_now

router = APIRouter(
    prefix="/quotations",
    tags=["quotations"]
)

@router.get("/statuses", response_model=dict)
def get_quotation_statuses():
    """获取所有报价单状态"""
    return {
        status_name: status_value
        for status_name, status_value in vars(QuotationStatus).items()
        if not status_name.startswith("_")
    }

@router.post("", response_model=QuotationPublic)
async def create_quotation(
    *,
    session: AsyncSessionDep,
    quotation_in: QuotationCreate,
    current_user: User = Depends(get_current_user_with_permissions([Permission.MANAGE_DATA])),
):
    """创建报价单"""
    try:
        from sqlalchemy.orm import selectinload

        # 创建报价单实例
        quotation = Quotation.from_orm(quotation_in)
        session.add(quotation)
        await session.commit()
        await session.refresh(quotation)

        # 重新加载报价单，并预加载客户信息
        result = await session.exec(
            select(Quotation)
            .where(Quotation.id == quotation.id)
            .options(selectinload(Quotation.customer))
        )
        created_quotation = result.one_or_none()

        if not created_quotation:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Failed to create quotation",
            )
        
        return created_quotation
    except Exception as e:
        await session.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

@router.get("", response_model=QuotationsPublic)
async def get_quotations(
    *,
    session: AsyncSessionDep,
    skip: int = 0,
    limit: int = 100,
    keyword: Optional[str] = None,
    customer_id: Optional[UUID] = None,
    status: Optional[str] = None,
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    current_user: User = Depends(get_current_user_with_permissions([Permission.MOLD_QUOTATION_READ])),
):
    """获取报价单列表"""
    from sqlalchemy.orm import selectinload

    query = select(Quotation).options(selectinload(Quotation.customer))

    if keyword:
        query = query.where(Quotation.title.ilike(f"%{keyword}%"))
    if customer_id:
        query = query.where(Quotation.customer_id == customer_id)
    if status:
        query = query.where(Quotation.status == status)
    if start_date:
        query = query.where(Quotation.created_at >= start_date)
    if end_date:
        query = query.where(Quotation.created_at <= end_date)

    count_result = await session.exec(select(func.count(Quotation.id)).select_from(query.subquery()))
    total = count_result.one()

    result = await session.exec(query.offset(skip).limit(limit))
    quotations = result.all()

    return QuotationsPublic(data=quotations, count=total)

@router.get("/{quotation_id}", response_model=QuotationPublic)
async def get_quotation(
    quotation_id: UUID,
    session: AsyncSessionDep,
    current_user: User = Depends(get_current_user_with_permissions([Permission.VIEW_DATA])),
):
    """获取单个报价单"""
    quotation = await session.get(Quotation, quotation_id)
    if not quotation:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, 
            detail="Quotation not found"
        )
    return quotation

@router.put("/{quotation_id}", response_model=QuotationPublic)
async def update_quotation(
    *,
    session: AsyncSessionDep,
    quotation_id: UUID,
    quotation_in: QuotationUpdate,
    current_user: User = Depends(get_current_user_with_permissions([Permission.MOLD_QUOTATION_UPDATE])),
):
    """更新报价单"""
    from sqlalchemy.orm import selectinload

    result = await session.exec(
        select(Quotation)
        .where(Quotation.id == quotation_id)
        .options(selectinload(Quotation.customer))
    )
    quotation = result.one_or_none()

    if not quotation:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Quotation not found",
        )

    try:
        update_data = quotation_in.dict(exclude_unset=True)
        for field, value in update_data.items():
            setattr(quotation, field, value)

        quotation.updated_at = cn_now()
        session.add(quotation)
        await session.commit()
        await session.refresh(quotation)
        
        # 重新加载 customer 关系，以确保在 refresh 后仍然可用
        await session.refresh(quotation, attribute_names=["customer"])

        return quotation
    except Exception as e:
        await session.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

@router.delete("/{quotation_id}")
async def delete_quotation(
    *,
    session: AsyncSessionDep,
    quotation_id: UUID,
    current_user: User = Depends(get_current_user_with_permissions([Permission.MANAGE_DATA])),
):
    """删除报价单"""
    quotation = await session.get(Quotation, quotation_id)
    if not quotation:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, 
            detail="Quotation not found"
        )
    
    try:
        # 检查报价单是否可以删除（例如：是否有关联的项目等）
        if quotation.projects or quotation.molds or quotation.products:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot delete quotation with associated records"
            )
        
        await session.delete(quotation)
        await session.commit()
        return {"message": "Quotation deleted successfully"}
    except HTTPException as e:
        raise e
    except Exception as e:
        await session.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

@router.post("/{quotation_id}/approve")
async def approve_quotation(
    *,
    session: AsyncSessionDep,
    quotation_id: UUID,
    current_user: User = Depends(get_current_user_with_permissions([Permission.MANAGE_DATA])),
):
    """审核通过报价单"""
    quotation = await session.get(Quotation, quotation_id)
    if not quotation:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, 
            detail="Quotation not found"
        )
    
    if quotation.status != QuotationStatus.PENDING:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only pending quotations can be approved"
        )
    
    try:
        quotation.status = QuotationStatus.APPROVED
        quotation.updated_at = cn_now()
        session.add(quotation)
        await session.commit()
        await session.refresh(quotation)
        return quotation
    except Exception as e:
        await session.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

@router.post("/{quotation_id}/reject")
async def reject_quotation(
    *,
    session: AsyncSessionDep,
    quotation_id: UUID,
    reason: str,
    current_user: User = Depends(get_current_user_with_permissions([Permission.MANAGE_DATA])),
):
    """拒绝报价单"""
    quotation = await session.get(Quotation, quotation_id)
    if not quotation:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, 
            detail="Quotation not found"
        )
    
    if quotation.status != QuotationStatus.PENDING:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only pending quotations can be rejected"
        )
    
    try:
        quotation.status = QuotationStatus.REJECTED
        quotation.notes = f"Rejected reason: {reason}"
        quotation.updated_at = cn_now()
        session.add(quotation)
        await session.commit()
        await session.refresh(quotation)
        return quotation
    except Exception as e:
        await session.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

@router.post("/{quotation_id}/accept")
async def accept_quotation(
    *,
    session: AsyncSessionDep,
    quotation_id: UUID,
    current_user: User = Depends(get_current_user_with_permissions([Permission.MANAGE_DATA])),
):
    """客户接受报价单"""
    quotation = await session.get(Quotation, quotation_id)
    if not quotation:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, 
            detail="Quotation not found"
        )
    
    if quotation.status != QuotationStatus.APPROVED:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only approved quotations can be accepted"
        )
    
    try:
        quotation.status = QuotationStatus.ACCEPTED
        quotation.updated_at = cn_now()
        session.add(quotation)
        await session.commit()
        await session.refresh(quotation)
        return quotation
    except Exception as e:
        await session.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e)) 