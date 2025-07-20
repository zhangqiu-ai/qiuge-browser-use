import uuid
from typing import Any, Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlmodel import col, delete, func, select, and_, or_
from sqlmodel.ext.asyncio.session import AsyncSession
from datetime import datetime

from app.api import deps
from app.utils.utils import cn_now
from app.models.steel.steel import (
    Steel,
    SteelCreate,
    SteelUpdate,
    SteelPublic,
    SteelsPublic,
)
from app.models import User
from app.my_logger import log

router = APIRouter(prefix="/steels", tags=["steels"])


@router.get("/", response_model=SteelsPublic)
async def read_steels(
    session: AsyncSession = Depends(deps.get_session),
    current_user: User = Depends(deps.get_current_user),
    skip: int = 0,
    limit: int = 100,
    search: Optional[str] = None,
    steel_type: Optional[str] = None,
    status: Optional[str] = None,
    supplier_id: Optional[uuid.UUID] = None,
    is_active: bool = True,
) -> Any:
    """
    获取钢料列表。
    支持多条件搜索和过滤：
    - 文本搜索（材料编码、名称）
    - 钢材类型过滤
    - 状态过滤
    - 供应商过滤
    """
    try:
        # 构建基础查询
        statement = select(Steel)
        
        conditions = []
        
        # 活跃状态过滤
        if is_active is not None:
            conditions.append(Steel.is_active == is_active)
        
        # 文本搜索
        if search:
            search_conditions = [
                Steel.material_code.ilike(f"%{search}%"),
                Steel.material_name.ilike(f"%{search}%"),
            ]
            conditions.append(or_(*search_conditions))
        
        # 钢材类型过滤
        if steel_type:
            conditions.append(Steel.steel_type == steel_type)
            
        # 状态过滤
        if status:
            conditions.append(Steel.status == status)
            
        # 供应商过滤
        if supplier_id:
            conditions.append(Steel.supplier_id == supplier_id)
        
        # 应用所有条件
        if conditions:
            statement = statement.where(and_(*conditions))
        
        # 排序
        statement = statement.order_by(Steel.created_at.desc())
        
        # 计算总数
        count_statement = select(func.count()).select_from(statement.subquery())
        count_result = await session.exec(count_statement)
        count = count_result.one()
        
        # 分页
        statement = statement.offset(skip).limit(limit)
        
        # 执行查询
        result = await session.exec(statement)
        steels = result.all()
        
        log.info(f"用户 {current_user.email} 查询钢料列表，返回 {len(steels)} 条记录，总计 {count} 条")
        
        return SteelsPublic(data=steels, count=count)
        
    except Exception as e:
        log.error(f"查询钢料列表失败: {str(e)}")
        raise HTTPException(status_code=500, detail="查询钢料列表失败")


@router.get("/{steel_id}", response_model=SteelPublic)
async def read_steel(
    steel_id: uuid.UUID,
    session: AsyncSession = Depends(deps.get_session),
    current_user: User = Depends(deps.get_current_user),
) -> Any:
    """
    根据ID获取钢料详情。
    """
    try:
        statement = select(Steel).where(Steel.id == steel_id)
        result = await session.exec(statement)
        steel = result.first()
        
        if not steel:
            log.warning(f"用户 {current_user.email} 尝试访问不存在的钢料: {steel_id}")
            raise HTTPException(status_code=404, detail="钢料不存在")
        
        log.info(f"用户 {current_user.email} 查询钢料详情: {steel.material_name}")
        return steel
        
    except HTTPException:
        raise
    except Exception as e:
        log.error(f"查询钢料详情失败: {str(e)}")
        raise HTTPException(status_code=500, detail="查询钢料详情失败")


@router.post("/", response_model=SteelPublic)
async def create_steel(
    steel_in: SteelCreate,
    session: AsyncSession = Depends(deps.get_session),
    current_user: User = Depends(deps.get_current_user),
) -> Any:
    """
    创建新钢料。
    """
    try:
        # 打印接收到的数据用于调试
        log.info(f"接收到的钢料数据: {steel_in.model_dump()}")
        
        # 检查材料编码是否已存在
        existing_steel = await session.exec(
            select(Steel).where(Steel.material_code == steel_in.material_code)
        )
        if existing_steel.first():
            log.warning(f"材料编码已存在: {steel_in.material_code}")
            raise HTTPException(status_code=400, detail="材料编码已存在")
        
        # 创建钢料对象
        steel_data = steel_in.model_dump(exclude_unset=True)
        log.info(f"准备创建钢料，数据: {steel_data}")
        
        steel = Steel(**steel_data)
        session.add(steel)
        await session.commit()
        await session.refresh(steel)
        
        log.info(f"用户 {current_user.email} 创建钢料成功: {steel.material_name}")
        return steel
        
    except HTTPException:
        raise
    except Exception as e:
        log.error(f"创建钢料失败，详细错误: {str(e)}")
        log.error(f"错误类型: {type(e)}")
        import traceback
        log.error(f"完整错误堆栈: {traceback.format_exc()}")
        await session.rollback()
        raise HTTPException(status_code=500, detail=f"创建钢料失败: {str(e)}")


@router.put("/{steel_id}", response_model=SteelPublic)
async def update_steel(
    steel_id: uuid.UUID,
    steel_in: SteelUpdate,
    session: AsyncSession = Depends(deps.get_session),
    current_user: User = Depends(deps.get_current_user),
) -> Any:
    """
    更新钢料信息。
    """
    try:
        # 查找现有钢料
        statement = select(Steel).where(Steel.id == steel_id)
        result = await session.exec(statement)
        steel = result.first()
        
        if not steel:
            log.warning(f"用户 {current_user.email} 尝试更新不存在的钢料: {steel_id}")
            raise HTTPException(status_code=404, detail="钢料不存在")
        
        # 检查材料编码是否与其他钢料冲突
        if steel_in.material_code and steel_in.material_code != steel.material_code:
            existing_steel = await session.exec(
                select(Steel).where(
                    and_(
                        Steel.material_code == steel_in.material_code,
                        Steel.id != steel_id
                    )
                )
            )
            if existing_steel.first():
                raise HTTPException(status_code=400, detail="材料编码已存在")
        
        # 更新字段
        update_data = steel_in.model_dump(exclude_unset=True)
        if update_data:
            update_data["updated_at"] = cn_now()
            for field, value in update_data.items():
                setattr(steel, field, value)
        
        session.add(steel)
        await session.commit()
        await session.refresh(steel)
        
        log.info(f"用户 {current_user.email} 更新钢料: {steel.material_name}")
        return steel
        
    except HTTPException:
        raise
    except Exception as e:
        log.error(f"更新钢料失败: {str(e)}")
        await session.rollback()
        raise HTTPException(status_code=500, detail="更新钢料失败")


@router.delete("/{steel_id}")
async def delete_steel(
    steel_id: uuid.UUID,
    session: AsyncSession = Depends(deps.get_session),
    current_user: User = Depends(deps.get_current_user),
) -> Any:
    """
    删除钢料。
    """
    try:
        # 查找钢料
        statement = select(Steel).where(Steel.id == steel_id)
        result = await session.exec(statement)
        steel = result.first()
        
        if not steel:
            log.warning(f"用户 {current_user.email} 尝试删除不存在的钢料: {steel_id}")
            raise HTTPException(status_code=404, detail="钢料不存在")
        
        # 执行删除
        await session.delete(steel)
        await session.commit()
        
        log.info(f"用户 {current_user.email} 删除钢料: {steel.material_name}")
        return {"message": "钢料删除成功"}
        
    except HTTPException:
        raise
    except Exception as e:
        log.error(f"删除钢料失败: {str(e)}")
        await session.rollback()
        raise HTTPException(status_code=500, detail="删除钢料失败")


@router.get("/steel-types/list")
async def get_steel_types(
    session: AsyncSession = Depends(deps.get_session),
    current_user: User = Depends(deps.get_current_user),
) -> Any:
    """
    获取钢材类型列表。
    包含预设类型和数据库中现有的类型。
    """
    try:
        # 预设的钢材类型
        preset_types = [
            "工具钢", "合金钢", "碳素钢", "不锈钢", "弹簧钢", "轴承钢",
            "NAK80", "P20", "718H", "H13", "S136", "SKD61", "SKD11",
            "DC53", "D2", "O1", "A2", "M2", "T1", "W1", "L6"
        ]
        
        # 从数据库中获取所有不同的钢材类型
        statement = select(Steel.steel_type).distinct().where(
            and_(Steel.steel_type.is_not(None), Steel.is_active == True)
        )
        result = await session.exec(statement)
        db_types = [item for item in result.all() if item]
        
        # 合并预设类型和数据库类型，去重并排序
        all_types = list(set(preset_types + db_types))
        all_types.sort()
        
        log.info(f"用户 {current_user.email} 获取钢材类型列表，返回 {len(all_types)} 种类型")
        
        return {"steel_types": all_types}
        
    except Exception as e:
        log.error(f"获取钢材类型列表失败: {str(e)}")
        raise HTTPException(status_code=500, detail="获取钢材类型列表失败")


@router.get("/statuses/list")
async def get_statuses(
    session: AsyncSession = Depends(deps.get_session),
    current_user: User = Depends(deps.get_current_user),
) -> Any:
    """
    获取钢料状态列表。
    """
    try:
        # 预定义的状态列表
        statuses = [
            {"value": "available", "label": "可用"},
            {"value": "reserved", "label": "预留"},
            {"value": "used", "label": "已使用"},
            {"value": "scrapped", "label": "报废"},
            {"value": "maintenance", "label": "维护中"},
        ]
        
        return {"statuses": statuses}
        
    except Exception as e:
        log.error(f"获取钢料状态列表失败: {str(e)}")
        raise HTTPException(status_code=500, detail="获取钢料状态列表失败") 