import uuid
from typing import Any, Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlmodel import col, delete, func, select, and_, or_
from sqlmodel.ext.asyncio.session import AsyncSession
from datetime import datetime

from app.api import deps
from app.models.mold.mold import (
    Mold,
    MoldCreate,
    MoldUpdate,
    MoldPublic,
    MoldsPublic,
    MoldStatus,
    MoldRequirementLevel,
    RunnerType,
    GateType,
    HotRunnerType,
)
from app.models import User
from app.my_logger import log

router = APIRouter(prefix="/molds", tags=["molds"])


@router.get("/", response_model=MoldsPublic)
async def read_molds(
    session: AsyncSession = Depends(deps.get_session),
    current_user: User = Depends(deps.get_current_user),
    skip: int = 0,
    limit: int = 100,
    search: Optional[str] = None,
    status: Optional[str] = None,
    customer_id: Optional[uuid.UUID] = None,
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    requirement_level: Optional[str] = None,
    is_active: bool = True,
) -> Any:
    """
    获取模具列表。
    支持多条件搜索和过滤：
    - 文本搜索（模具编号、名称）
    - 状态过滤
    - 客户过滤
    - 日期范围过滤
    - 要求等级过滤
    """
    # 构建基础查询
    query = select(Mold).where(col(Mold.is_active) == is_active)
    count_query = (
        select(func.count()).select_from(Mold).where(col(Mold.is_active) == is_active)
    )

    # 添加过滤条件
    filters = []

    if search:
        search_filter = or_(
            col(Mold.mold_number).contains(search), col(Mold.mold_name).contains(search)
        )
        filters.append(search_filter)

    if status:
        filters.append(col(Mold.status) == status)

    if customer_id:
        filters.append(col(Mold.customer_id) == customer_id)

    if start_date:
        filters.append(col(Mold.created_at) >= start_date)

    if end_date:
        filters.append(col(Mold.created_at) <= end_date)

    if requirement_level:
        filters.append(col(Mold.requirement_level) == requirement_level)

    if filters:
        filter_condition = and_(*filters)
        query = query.where(filter_condition)
        count_query = count_query.where(filter_condition)

    # 获取总数
    total_result = await session.exec(count_query)
    total = total_result.one()

    # 获取分页数据
    query = query.offset(skip).limit(limit)
    molds_result = await session.exec(query)
    molds = molds_result.all()

    return MoldsPublic(data=molds, count=total)


@router.post("/", response_model=MoldPublic)
async def create_mold(
    *,
    mold_in: MoldCreate,
    current_user: User = Depends(deps.get_current_user),
    session: AsyncSession = Depends(deps.get_session),
) -> Any:
    """
    创建新模具。
    """
    # 检查客户是否存在
    from app.models.customer.customer import Customer

    customer = await session.get(Customer, mold_in.customer_id)
    if not customer:
        raise HTTPException(
            status_code=404,
            detail="Customer not found",
        )

    # 检查模具编号是否已存在
    try:
        statement = select(Mold).where(col(Mold.mold_number) == mold_in.mold_number)
        existing_mold_result = await session.exec(statement)
        existing_mold = existing_mold_result.first()
        if existing_mold:
            raise HTTPException(
                status_code=400,
                detail="Mold with this number already exists",
            )
    except Exception as e:
        # 如果不是重复编号错误，重新抛出
        if "already exists" not in str(e):
            raise HTTPException(
                status_code=400,
                detail=f"Error checking mold number: {str(e)}",
            )
        raise e

    # 如果指定了报价单ID，检查报价单是否存在
    if mold_in.quotation_id:
        from app.models.quotation.quotation import Quotation

        quotation = await session.get(Quotation, mold_in.quotation_id)
        if not quotation:
            raise HTTPException(
                status_code=404,
                detail="Quotation not found",
            )

    # 如果指定了钢材ID，检查钢材是否存在
    if mold_in.steel_id:
        from app.models.steel.steel import Steel

        steel = await session.get(Steel, mold_in.steel_id)
        if not steel:
            raise HTTPException(
                status_code=404,
                detail="Steel not found",
            )

    # 如果指定了塑料ID，检查塑料是否存在
    if mold_in.plastic_id:
        from app.models.plastic.plastic import Plastic

        plastic = await session.get(Plastic, mold_in.plastic_id)
        if not plastic:
            raise HTTPException(
                status_code=404,
                detail="Plastic not found",
            )

    # 创建新模具
    try:
        mold_data = mold_in.dict()
        # 确保必要的字段有默认值
        if 'status' not in mold_data or not mold_data['status']:
            mold_data['status'] = MoldStatus.PLANNING
        if 'is_active' not in mold_data:
            mold_data['is_active'] = True
            
        mold = Mold(**mold_data)
        session.add(mold)
        await session.commit()
        await session.refresh(mold)
        return mold
    except Exception as e:
        await session.rollback()
        raise HTTPException(
            status_code=400,
            detail=f"Error creating mold: {str(e)}",
        )


@router.get("/{mold_id}", response_model=MoldPublic)
async def read_mold(
    mold_id: uuid.UUID,
    current_user: User = Depends(deps.get_current_user),
    session: AsyncSession = Depends(deps.get_session),
) -> Any:
    """
    根据ID获取模具详情。
    """
    mold = await session.get(Mold, mold_id)
    if not mold:
        raise HTTPException(status_code=404, detail="Mold not found")
    return mold


@router.put("/{mold_id}", response_model=MoldPublic)
async def update_mold(
    *,
    mold_id: uuid.UUID,
    mold_in: MoldUpdate,
    current_user: User = Depends(deps.get_current_user),
    session: AsyncSession = Depends(deps.get_session),
) -> Any:
    """
    更新模具信息。
    """
    mold = await session.get(Mold, mold_id)
    if not mold:
        raise HTTPException(status_code=404, detail="Mold not found")

    # 如果更新了模具编号，检查是否与其他模具冲突
    if mold_in.mold_number and mold_in.mold_number != mold.mold_number:
        statement = select(Mold).where(
            and_(col(Mold.mold_number) == mold_in.mold_number, col(Mold.id) != mold_id)
        )
        existing_mold_result = await session.exec(statement)
        existing_mold = existing_mold_result.first()
        if existing_mold:
            raise HTTPException(
                status_code=400,
                detail="Mold with this number already exists",
            )

    # 更新模具信息
    mold_data = mold_in.model_dump(exclude_unset=True)
    for field, value in mold_data.items():
        setattr(mold, field, value)

    # 更新更新时间
    mold.updated_at = datetime.now()

    session.add(mold)
    await session.commit()
    await session.refresh(mold)

    return mold


@router.delete("/{mold_id}")
async def delete_mold(
    *,
    mold_id: uuid.UUID,
    current_user: User = Depends(deps.get_current_user),
    session: AsyncSession = Depends(deps.get_session),
) -> Any:
    """
    删除模具。
    """
    mold = await session.get(Mold, mold_id)
    if not mold:
        raise HTTPException(
            status_code=404, 
            detail="Mold not found"
        )
    
    try:
        # 级联删除：清理相关引用
        # 1. 清理项目中的mold_ids
        from app.models.project.project import Project
        projects_result = await session.exec(select(Project).where(Project.mold_ids.is_not(None)))
        projects = projects_result.all()
        for project in projects:
            if project.mold_ids and str(mold_id) in project.mold_ids:
                project.mold_ids = [mid for mid in project.mold_ids if mid != str(mold_id)]
                if not project.mold_ids:  # 如果列表为空，设置为None
                    project.mold_ids = None
                session.add(project)
        
        # 2. 清理产品的mold_id引用
        from app.models.product.product import Product
        products_result = await session.exec(select(Product).where(Product.mold_id == mold_id))
        products = products_result.all()
        for product in products:
            product.mold_id = None
            session.add(product)
        
        # 3. 删除模具本身
        await session.delete(mold)
        await session.commit()
        return {"message": "Mold deleted successfully"}
    except Exception as e:
        await session.rollback()
        raise HTTPException(status_code=400, detail=str(e))


@router.get("/enums/status", response_model=List[str])
async def get_mold_statuses() -> Any:
    """
    获取所有可用的模具状态。
    """
    return [
        MoldStatus.PLANNING,
        MoldStatus.IN_PROGRESS,
        MoldStatus.COMPLETED,
        MoldStatus.DELIVERED,
        MoldStatus.SCRAPPED,
    ]


@router.get("/enums/requirement-levels", response_model=List[str])
async def get_requirement_levels() -> Any:
    """
    获取所有可用的模具要求等级。
    """
    return [
        MoldRequirementLevel.HIGH,
        MoldRequirementLevel.MEDIUM,
        MoldRequirementLevel.LOW,
    ]


@router.get("/enums/runner-types", response_model=List[str])
async def get_runner_types() -> Any:
    """
    获取所有可用的流道类型。
    """
    return [
        RunnerType.COLD_RUNNER,
        RunnerType.HOT_RUNNER,
    ]


@router.get("/enums/gate-types", response_model=List[str])
async def get_gate_types() -> Any:
    """
    获取所有可用的浇口类型。
    """
    return [
        GateType.SPRUE_GATE,
        GateType.PIN_POINT_GATE,
        GateType.SUBMARINE_GATE,
        GateType.EDGE_GATE,
        GateType.FAN_GATE,
        GateType.OTHER,
    ]


@router.get("/enums/hot-runner-types", response_model=List[str])
async def get_hot_runner_types() -> Any:
    """
    获取所有可用的热流道类型。
    """
    return [
        HotRunnerType.VALVE,
        HotRunnerType.SEQUENCE,
        HotRunnerType.PIN_POINT,
        HotRunnerType.OPEN,
        HotRunnerType.OTHER,
    ]


@router.get("/{mold_id}/products")
async def get_mold_products(
    mold_id: uuid.UUID,
    current_user: User = Depends(deps.get_current_user),
    session: AsyncSession = Depends(deps.get_session),
) -> Any:
    """
    获取指定模具关联的所有产品。
    """
    from sqlalchemy.orm import selectinload
    from app.models.product.product import Product
    
    # 检查模具是否存在
    mold = await session.get(Mold, mold_id)
    if not mold:
        raise HTTPException(status_code=404, detail="Mold not found")
    
    # 查询该模具关联的所有产品
    statement = select(Product).where(Product.mold_id == mold_id)
    products_result = await session.exec(statement)
    products = products_result.all()
    
    return {
        "mold": {
            "id": mold.id,
            "mold_name": mold.mold_name,
            "mold_number": mold.mold_number,
        },
        "products": products,
        "count": len(products)
    }
