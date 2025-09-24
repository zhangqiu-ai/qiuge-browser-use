import uuid
from sqlmodel import Field, SQLModel, Relationship
from typing import Optional, List, Dict, Any, TYPE_CHECKING
from decimal import Decimal
from sqlalchemy import JSON, Numeric
from datetime import datetime

if TYPE_CHECKING:
    from ..customer.customer import Customer
    from ..mold.mold import Mold
    from ..project.project import Project
    from ..product.product import Product

from ..common import FieldTemplate, FieldTemplatesPublic, MoldTechnicalRequirementBase
from app.utils.utils import cn_now
from ..customer.customer import CustomerPublic


# 报价单状态
class QuotationStatus:
    DRAFT = "draft"  # 草稿
    PENDING = "pending"  # 待审核
    APPROVED = "approved"  # 已审核
    REJECTED = "rejected"  # 已拒绝
    EXPIRED = "expired"  # 已过期
    ACCEPTED = "accepted"  # 客户已接受
    CANCELLED = "cancelled"  # 已取消


# 报价单基类
class QuotationBase(MoldTechnicalRequirementBase):
    quotation_number: str = Field(index=True, max_length=50)  # 报价单编号
    title: str = Field(max_length=255)  # 报价单标题
    status: str = Field(default=QuotationStatus.DRAFT, max_length=50)  # 状态
    currency: str | None = Field(default="CNY", max_length=10)  # 币种
    quotation_type: str | None = Field(
        default=None, max_length=20
    )  # 类型(比如：塑料模具、硅胶模具等等)
    plastic_type: str | None = Field(
        default=None, max_length=20, description="塑料类型"
    )  # 塑料类型(比如：PP、PE、ABS等)
    steel_type: str | None = Field(
        default=None, max_length=20, description="钢材类型"
    )  # 钢材类型(比如：SUS304、SUS316等)

    # 价格信息
    total: Decimal = Field(sa_type=Numeric(12, 2))  # 总计（含税）

    notes: Optional[str] | None = Field(default=None)  # 备注
    terms_and_conditions: Optional[str] | None = Field(default=None)  # 条款和条件

    # 报价单明细，存储为JSON
    items: List[Dict[str, Any]] = Field(
        default=[],
        sa_type=JSON,
        description="报价单明细列表，每个明细包含: material_type, material_id, quantity, unit, unit_price等",
    )

    # 其他动态属性
    attributes: Dict[str, Any] | None = Field(
        default={}, sa_type=JSON, description="存储动态添加的自定义字段"
    )


# Properties to receive via API on creation
class QuotationCreate(QuotationBase):
    customer_id: uuid.UUID


# Properties to receive via API on update
class QuotationUpdate(SQLModel):
    title: Optional[str] | None = Field(default=None, max_length=255)
    status: Optional[str] | None = Field(default=None, max_length=50)
    valid_until: Optional[datetime] | None = None
    currency: Optional[str] | None = Field(default=None, max_length=10)
    exchange_rate: Optional[Decimal] | None = Field(default=None)
    notes: Optional[str] | None = None
    terms_and_conditions: Optional[str] | None = None
    items: Optional[List[Dict[str, Any]]] | None = None
    attributes: Optional[Dict[str, Any]] | None = None

    # Technical specs
    requirement_level: Optional[str] | None = Field(
        default=None, max_length=20, description="模具要求等级"
    )
    mold_life_shots: Optional[int] | None = Field(
        default=None, description="模具设计寿命（模次）"
    )
    runner_type: Optional[str] | None = Field(
        default=None, max_length=50, description="流道类型"
    )
    gate_type: Optional[str] | None = Field(
        default=None, max_length=50, description="浇口类型"
    )
    gate_count: Optional[int] | None = Field(default=None, description="进胶点数量")
    hot_runner_type: Optional[str] | None = Field(
        default=None, max_length=50, description="热流道类型"
    )


# Database model
class Quotation(QuotationBase, table=True):
    __tablename__ = "quotation"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    customer_id: uuid.UUID = Field(foreign_key="customer.id")  # 客户ID，用于数据库关联

    # 通过 relationship 自动关联客户信息，不需要手动填写
    customer: "Customer" = Relationship(back_populates="quotations")

    # 关联的模具列表
    molds: List["Mold"] = Relationship(back_populates="quotation")

    # 关联的项目列表
    projects: List["Project"] = Relationship(back_populates="quotation")

    # 关联的产品列表
    products: List["Product"] = Relationship(back_populates="quotation")

    created_at: datetime = Field(default_factory=cn_now)  # 创建时间
    updated_at: datetime = Field(default_factory=cn_now)  # 更新时间


# Properties to return via API
class QuotationPublic(QuotationBase):
    id: uuid.UUID
    customer_id: uuid.UUID
    customer: Optional[CustomerPublic] = None


class QuotationsPublic(SQLModel):
    data: List[QuotationPublic]
    count: int


# 用于定义字段模板的模型
class QuotationFieldTemplate(FieldTemplate):
    pass


# 用于管理字段模板的响应模型
class QuotationFieldTemplatesPublic(FieldTemplatesPublic):
    pass
