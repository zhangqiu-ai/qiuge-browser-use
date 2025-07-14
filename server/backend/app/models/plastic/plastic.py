from datetime import datetime
import uuid
from app.utils.utils import cn_now
from sqlmodel import Field, SQLModel, Relationship
from typing import Optional, List, Dict, Any, TYPE_CHECKING
from decimal import Decimal
from sqlalchemy import JSON, Numeric

if TYPE_CHECKING:
    from ..supplier.supplier import Supplier

from ..common import FieldTemplate, FieldTemplatesPublic


# Shared properties
class PlasticBase(SQLModel):
    material_code: str = Field(index=True, max_length=100)  # 材料编码
    material_name: str = Field(index=True, max_length=255)  # 材料名称
    plastic_type: Optional[str] | None = Field(default=None, max_length=100)  # 塑料类型（PP、PE、ABS等）
    density: Optional[Decimal] | None = Field(
        default=None, sa_type=Numeric(10, 2)
    )  # 密度
    material_standard: Optional[str] | None = Field(
        default=None, max_length=100
    )  # 材质标准
    color: Optional[str] | None = Field(default=None, max_length=50)  # 颜色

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

    # 动态属性字段
    attributes: Dict[str, Any] | None = Field(
        default={},
        sa_type=JSON,
        description="存储动态添加的自定义字段，如熔点、拉伸强度等特殊属性",
    )


# Properties to receive via API on creation
class PlasticCreate(PlasticBase):
    pass


# Properties to receive via API on update, all are optional
class PlasticUpdate(SQLModel):
    material_code: Optional[str] | None = Field(default=None, max_length=100)
    material_name: Optional[str] | None = Field(default=None, max_length=255)
    plastic_type: Optional[str] | None = Field(default=None, max_length=100)
    density: Optional[Decimal] | None = Field(default=None)
    material_standard: Optional[str] | None = Field(default=None, max_length=100)
    color: Optional[str] | None = Field(default=None, max_length=50)

    unit_price: Optional[Decimal] | None = Field(default=None)
    status: Optional[str] | None = Field(default=None, max_length=50)

    notes: Optional[str] | None = Field(default=None)
    is_active: Optional[bool] | None = Field(default=None)
    attributes: Optional[Dict[str, Any]] | None = Field(default=None)


# Database model
class Plastic(PlasticBase, table=True):
    __tablename__ = "plastic"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    supplier_id: Optional[uuid.UUID] = Field(
        default=None, foreign_key="supplier.id"
    )  # 供应商ID
    supplier: Optional["Supplier"] | None = Relationship(
        back_populates="plastics"
    )  # 供应商

    created_at: datetime = Field(default_factory=cn_now)  # 创建时间
    updated_at: datetime = Field(default_factory=cn_now)  # 更新时间


# Properties to return via API
class PlasticPublic(PlasticBase):
    id: uuid.UUID
    supplier_id: Optional[uuid.UUID] = None


class PlasticsPublic(SQLModel):
    data: List[PlasticPublic]
    count: int


# 用于定义字段模板的模型
class PlasticFieldTemplate(FieldTemplate):
    pass


# 用于管理字段模板的响应模型
class PlasticFieldTemplatesPublic(FieldTemplatesPublic):
    pass
