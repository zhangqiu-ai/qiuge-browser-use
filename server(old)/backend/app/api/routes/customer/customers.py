import uuid
from typing import Any, Optional, List
from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import col, delete, func, select
from sqlmodel.ext.asyncio.session import AsyncSession

from app.api import deps
from app.models.customer.customer import (
    Customer,
    CustomerCreate,
    CustomerUpdate,
    CustomerPublic,
    CustomersPublic,
)
from app.models import User
from app.my_logger import log

router = APIRouter(prefix="/customers", tags=["customers"])


@router.get("/", response_model=CustomersPublic)
async def read_customers(
    session: AsyncSession = Depends(deps.get_session),
    current_user: User = Depends(deps.get_current_user),
    skip: int = 0,
    limit: int = 100,
    search: Optional[str] = None,
) -> Any:
    """
    获取客户列表。
    支持分页和搜索功能。
    """
    # 构建基础查询
    query = select(Customer)
    count_query = select(func.count()).select_from(Customer)

    # 如果有搜索条件，添加搜索过滤
    if search:
        search_filter = (
            (col(Customer.name).contains(search)) |
            (col(Customer.contact_name).contains(search)) |
            (col(Customer.phone).contains(search)) |
            (col(Customer.email).contains(search))
        )
        query = query.where(search_filter)
        count_query = count_query.where(search_filter)

    # 获取总数
    total_result = await session.exec(count_query)
    total = total_result.one()

    # 获取分页数据
    query = query.offset(skip).limit(limit)
    customers_result = await session.exec(query)
    customers = customers_result.all()

    return CustomersPublic(data=customers, count=total)


@router.post("/", response_model=CustomerPublic)
async def create_customer(
    *,
    customer_in: CustomerCreate,
    current_user: User = Depends(deps.get_current_user),
    session: AsyncSession = Depends(deps.get_session),
) -> Any:
    """
    创建新客户。
    """
    # 创建新客户
    customer = Customer.from_orm(customer_in)
    session.add(customer)
    await session.commit()
    await session.refresh(customer)

    return customer


@router.get("/{customer_id}", response_model=CustomerPublic)
async def read_customer(
    customer_id: uuid.UUID,
    current_user: User = Depends(deps.get_current_user),
    session: AsyncSession = Depends(deps.get_session),
) -> Any:
    """
    根据ID获取客户详情。
    """
    customer = await session.get(Customer, customer_id)
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")
    return customer


@router.put("/{customer_id}", response_model=CustomerPublic)
async def update_customer(
    *,
    customer_id: uuid.UUID,
    customer_in: CustomerUpdate,
    current_user: User = Depends(deps.get_current_user),
    session: AsyncSession = Depends(deps.get_session),
) -> Any:
    """
    更新客户信息。
    """
    customer = await session.get(Customer, customer_id)
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    # 更新客户信息
    customer_data = customer_in.model_dump(exclude_unset=True)
    for field, value in customer_data.items():
        setattr(customer, field, value)

    session.add(customer)
    await session.commit()
    await session.refresh(customer)

    return customer


@router.delete("/{customer_id}")
async def delete_customer(
    *,
    customer_id: uuid.UUID,
    current_user: User = Depends(deps.get_current_user),
    session: AsyncSession = Depends(deps.get_session),
) -> Any:
    """
    删除客户。
    """
    customer = await session.get(Customer, customer_id)
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    # TODO: 检查是否有关联的订单、报价等数据
    # 如果有关联数据，可能需要决定是否允许删除

    await session.delete(customer)
    await session.commit()

    return {"message": "Customer deleted successfully"} 