import uuid
from app.models.assembly.assembly import ProductAssembly
from sqlmodel import Field, SQLModel, Relationship, LargeBinary
from typing import Optional, List, Dict, Any, TYPE_CHECKING
from decimal import Decimal
from sqlalchemy import JSON, Numeric
from datetime import datetime

if TYPE_CHECKING:
    from ..customer.customer import Customer
    from ..quotation.quotation import Quotation
    from ..mold.mold import Mold
    from ..plastic.plastic import Plastic
    from ..personal_task.personal_task import PersonalTask

from ..common import FieldTemplate, FieldTemplatesPublic
from app.utils.utils import cn_now


# 产品状态
class ProductStatus:
    PLANNING = "planning"  # 规划中
    IN_DEVELOPMENT = "in_development"  # 开发中
    TRIAL_PRODUCTION = "trial_production"  # 试产中
    MASS_PRODUCTION = "mass_production"  # 量产中
    DISCONTINUED = "discontinued"  # 已停产


# 产品基类
class ProductBase(SQLModel):
    product_number: str = Field(index=True, max_length=50)  # 产品编号
    product_name: str = Field(max_length=255)  # 产品名称
    product_type: str = Field(max_length=50)  # 产品类型
    image_data: bytes | None = Field(default=None, sa_type=LargeBinary)

    # 产品规格
    specifications: Dict[str, Any] = Field(
        default={}, sa_type=JSON, description="产品规格，包括：尺寸、重量、颜色等"
    )

    # 产品参数
    technical_parameters: Dict[str, Any] = Field(
        default={}, sa_type=JSON, description="技术参数，包括：材料要求、性能指标等"
    )

    # 包装信息
    packaging_info: Dict[str, Any] = Field(
        default={}, sa_type=JSON, description="包装信息，包括：包装方式、单箱数量等"
    )

    # 质量要求
    quality_requirements: str | None = Field(default=None)  # 质量要求

    # 生产信息
    production_cycle: int | None = Field(default=None)  # 生产周期(天)
    min_order_quantity: int | None = Field(default=None)  # 最小订单量
    annual_demand: int | None = Field(default=None)  # 年需求量

    # 成本信息
    unit_cost: Optional[Decimal] | None = Field(
        default=None, sa_type=Numeric(12, 2)
    )  # 单位成本
    target_price: Optional[Decimal] | None = Field(
        default=None, sa_type=Numeric(12, 2)
    )  # 目标价格

    # 文件信息
    design_files: List[Dict[str, Any]] = Field(
        default=[], sa_type=JSON, description="设计文件列表，包含2D图纸、3D模型等"
    )

    # 状态信息
    status: str = Field(default=ProductStatus.PLANNING, max_length=20)  # 产品状态
    is_active: bool = Field(default=True)  # 是否激活

    # 其他信息
    notes: Optional[str] | None = Field(default=None)  # 备注

    # 动态属性字段
    attributes: Dict[str, Any] | None = Field(
        default={}, sa_type=JSON, description="存储动态添加的自定义字段"
    )


# Properties to receive via API on creation
class ProductCreate(ProductBase):
    customer_id: uuid.UUID


# Properties to receive via API on update
class ProductUpdate(SQLModel):
    product_number: Optional[str] | None = Field(default=None, max_length=50)
    product_name: Optional[str] | None = Field(default=None, max_length=255)
    product_type: Optional[str] | None = Field(default=None, max_length=50)
    image_data: bytes | None = Field(default=None, sa_type=LargeBinary)
    specifications: Optional[Dict[str, Any]] | None = None
    technical_parameters: Optional[Dict[str, Any]] | None = None
    packaging_info: Optional[Dict[str, Any]] | None = None
    quality_requirements: Optional[str] | None = None
    production_cycle: Optional[int] | None = None
    min_order_quantity: Optional[int] | None = None
    annual_demand: Optional[int] | None = None
    unit_cost: Optional[Decimal] | None = None
    target_price: Optional[Decimal] | None = None
    design_files: Optional[List[Dict[str, Any]]] | None = None
    status: Optional[str] | None = Field(default=None, max_length=20)
    is_active: Optional[bool] | None = None
    notes: Optional[str] | None = None
    attributes: Optional[Dict[str, Any]] | None = None

    # 关联ID更新
    customer_id: Optional[uuid.UUID] | None = None
    quotation_id: Optional[uuid.UUID] | None = None
    mold_id: Optional[uuid.UUID] | None = None
    plastic_id: Optional[uuid.UUID] | None = None


# Database model
class Product(ProductBase, table=True):
    __tablename__ = "product"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)

    # 客户关联
    customer_id: uuid.UUID = Field(foreign_key="customer.id")  # 客户ID
    customer: "Customer" = Relationship(back_populates="products")  # 客户

    # 报价单关联
    quotation_id: Optional[uuid.UUID] = Field(
        default=None, foreign_key="quotation.id"
    )  # 关联的报价单ID
    quotation: Optional["Quotation"] = Relationship(back_populates="products")  # 报价单

    # 模具关联
    mold_id: Optional[uuid.UUID] = Field(default=None, foreign_key="mold.id")  # 模具ID
    mold: Optional["Mold"] = Relationship(back_populates="products")  # 模具

    # 材料关联
    plastic_id: Optional[uuid.UUID] = Field(
        default=None, foreign_key="plastic.id"
    )  # 塑料ID
    plastic: Optional["Plastic"] = Relationship()  # 塑料

    # 个人任务关联
    personal_tasks: List["PersonalTask"] = Relationship(back_populates="product")  # 个人任务列表

    # 组装关联
    child_assemblies: Optional[List["ProductAssembly"]] = Relationship(
        back_populates="parent_product",
        sa_relationship_kwargs={"foreign_keys": "[ProductAssembly.parent_product_id]"},
    )
    parent_assemblies: Optional[List["ProductAssembly"]] = Relationship(
        back_populates="child_product",
        sa_relationship_kwargs={"foreign_keys": "[ProductAssembly.child_product_id]"},
    )

    created_at: datetime = Field(default_factory=cn_now)  # 创建时间
    updated_at: datetime = Field(default_factory=cn_now)  # 更新时


# Properties to return via API
class ProductPublic(ProductBase):
    id: uuid.UUID
    customer_id: uuid.UUID
    quotation_id: Optional[uuid.UUID] = None
    mold_id: Optional[uuid.UUID] = None
    plastic_id: Optional[uuid.UUID] = None


class ProductsPublic(SQLModel):
    data: List[ProductPublic]
    count: int


# 用于定义字段模板的模型
class ProductFieldTemplate(FieldTemplate):
    pass


# 用于管理字段模板的响应模型
class ProductFieldTemplatesPublic(FieldTemplatesPublic):
    pass
