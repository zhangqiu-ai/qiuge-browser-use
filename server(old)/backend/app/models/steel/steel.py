import uuid
from datetime import datetime
from sqlmodel import Field, SQLModel, Relationship
from typing import Optional, List, Dict, Any, TYPE_CHECKING
from decimal import Decimal
from sqlalchemy import JSON, Numeric

if TYPE_CHECKING:
    from ..supplier.supplier import Supplier

from ..common import FieldTemplate, FieldTemplatesPublic
from app.utils.utils import cn_now


# Shared properties
class SteelBase(SQLModel):
    material_code: str = Field(index=True, max_length=100)  # 材料编码
    material_name: str = Field(index=True, max_length=255)  # 材料名称
    steel_type: str | None = Field(max_length=100)  # 钢材类型（板材、型材等）
    density: Optional[Decimal] | None = Field(
        default=None, sa_type=Numeric(10, 2)
    )  # 密度
    material_standard: Optional[str] | None = Field(
        default=None, max_length=100
    )  # 材质标准
    surface_treatment: Optional[str] | None = Field(
        default=None, max_length=100
    )  # 表面处理

    # 价格信息
    unit_price: Optional[Decimal] | None = Field(
        default=None, sa_type=Numeric(10, 2)
    )  # 单价

    # 状态信息
    status: str | None = Field(
        default="available", max_length=50
    )  # 状态(available, reserved, scrapped等)

    notes: Optional[str] | None = Field(default=None)  # 备注
    is_active: bool = Field(default=True)

    created_at: datetime = Field(default_factory=cn_now)  # 创建时间
    updated_at: datetime = Field(default_factory=cn_now)  # 更新时间

    # 动态属性字段
    attributes: Dict[str, Any] = Field(
        default_factory=dict,
        sa_type=JSON,
        description="存储动态添加的自定义字段，如硬度、强度等特殊属性",
    )


# Properties to receive via API on creation
class SteelCreate(SQLModel):
    material_code: str = Field(max_length=100)  # 材料编码
    material_name: str = Field(max_length=255)  # 材料名称
    steel_type: Optional[str] = Field(default=None, max_length=100)  # 钢材类型
    density: Optional[Decimal] = Field(default=None)  # 密度
    material_standard: Optional[str] = Field(default=None, max_length=100)  # 材质标准
    surface_treatment: Optional[str] = Field(default=None, max_length=100)  # 表面处理
    unit_price: Optional[Decimal] = Field(default=None)  # 单价
    status: Optional[str] = Field(default="available", max_length=50)  # 状态
    notes: Optional[str] = Field(default=None)  # 备注
    is_active: Optional[bool] = Field(default=True)
    supplier_id: Optional[uuid.UUID] = Field(default=None)  # 供应商ID
    attributes: Optional[Dict[str, Any]] = Field(default_factory=dict)  # 动态属性字段


# Properties to receive via API on update, all are optional
class SteelUpdate(SQLModel):
    material_code: Optional[str] | None = Field(default=None, max_length=100)
    material_name: Optional[str] | None = Field(default=None, max_length=255)
    steel_type: Optional[str] | None = Field(default=None, max_length=100)
    material_standard: Optional[str] | None = Field(default=None, max_length=100)
    surface_treatment: Optional[str] | None = Field(default=None, max_length=100)

    unit_price: Optional[Decimal] | None = Field(default=None)

    status: Optional[str] | None = Field(default=None, max_length=50)

    notes: Optional[str] | None = Field(default=None)
    is_active: Optional[bool] | None = Field(default=None)
    attributes: Optional[Dict[str, Any]] = Field(default=None)


# Database model
class Steel(SteelBase, table=True):
    __tablename__ = "steel"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    supplier_id: Optional[uuid.UUID] = Field(
        default=None, foreign_key="supplier.id"
    )  # 供应商ID
    supplier: Optional["Supplier"] | None = Relationship(
        back_populates="steels"
    )  # 供应商


# Properties to return via API
class SteelPublic(SteelBase):
    id: uuid.UUID
    supplier_id: Optional[uuid.UUID] = None


class SteelsPublic(SQLModel):
    data: List[SteelPublic]
    count: int


# 用于定义字段模板的模型
class SteelFieldTemplate(FieldTemplate):
    pass


# 用于管理字段模板的响应模型
class SteelFieldTemplatesPublic(FieldTemplatesPublic):
    pass
