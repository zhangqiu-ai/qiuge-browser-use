import uuid
from sqlmodel import Field, SQLModel, Relationship
from typing import Optional, List, Dict, Any, TYPE_CHECKING
from decimal import Decimal
from sqlalchemy import JSON, Numeric
from datetime import datetime

if TYPE_CHECKING:
    from ..customer.customer import Customer
    from ..quotation.quotation import Quotation
    from ..steel.steel import Steel
    from ..plastic.plastic import Plastic
    from ..trial_molding.trial_molding import TrialMolding
    from ..product.product import Product
    from ..mold_development.mold_development import MoldDevelopment
    from ..mold_modification.mold_modification import MoldModification

from ..common import (
    FieldTemplate,
    FieldTemplatesPublic,
    MoldTechnicalRequirementBase,
)
from app.utils.utils import cn_now


# 模具状态
class MoldStatus:
    PLANNING = "planning"  # 规划中
    IN_PROGRESS = "in_progress"  # 制作中
    COMPLETED = "completed"  # 已完成
    DELIVERED = "delivered"  # 已交付
    SCRAPPED = "scrapped"  # 已报废


# 模具要求等级
class MoldRequirementLevel:
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"


# 流道类型
class RunnerType:
    COLD_RUNNER = "cold_runner"  # 冷流道
    HOT_RUNNER = "hot_runner"  # 热流道


# 浇口类型
class GateType:
    SPRUE_GATE = "sprue_gate"  # 大水口
    PIN_POINT_GATE = "pin_point_gate"  # 点浇口
    SUBMARINE_GATE = "submarine_gate"  # 潜水口
    EDGE_GATE = "edge_gate"  # 边浇口
    FAN_GATE = "fan_gate"  # 扇形浇口
    OTHER = "other"  # 其他类型


# 热流道类型
class HotRunnerType:
    VALVE = "valve"  # 针阀式
    SEQUENCE = "sequence"  # 顺序阀
    PIN_POINT = "pin_point"  # 针点式
    OPEN = "open"  # 开放式
    OTHER = "other"  # 其他类型


# 模具基类
class MoldBase(MoldTechnicalRequirementBase):
    mold_number: str = Field(index=True, max_length=50)  # 模具编号
    mold_name: str = Field(max_length=255)  # 模具名称
    mold_year: int = Field(default=2025)  # 模具年份
    mold_type: Optional[str] | None = Field(default=None, max_length=20)  # 模具类型
    requirement_level: Optional[str] | None = Field(
        default=None, max_length=20
    )  # 模具要求等级

    # 关联ID
    customer_id: uuid.UUID  # 客户ID
    quotation_id: Optional[uuid.UUID] | None = Field(default=None)  # 报价单ID
    steel_id: Optional[uuid.UUID] | None = Field(default=None)  # 钢材ID
    plastic_id: Optional[uuid.UUID] | None = Field(default=None)  # 塑料ID

    # 重要日期
    project_start_date: Optional[datetime] | None = Field(default=None)  # 立项日期
    planned_delivery_date: Optional[datetime] | None = Field(
        default=None
    )  # 计划交付日期
    actual_delivery_date: Optional[datetime] | None = None  # 实际交付日期
    mold_transfer_date: Optional[datetime] | None = None  # 移模日期

    # 模具规格
    cavity_number: str | None = Field(default=None)  # 模腔数
    mold_size: str | None = Field(default=None, max_length=100)  # 模具尺寸
    mold_material: str | None = Field(default=None, max_length=100)  # 模具材质
    mold_life_shots: Optional[int] | None = Field(default=None)  # 模具寿命
    runner_type: Optional[str] | None = Field(default=None, max_length=50)  # 流道类型
    gate_type: Optional[str] | None = Field(default=None, max_length=50)  # 浇口类型
    gate_count: Optional[int] | None = Field(default=None)  # 浇口数量
    hot_runner_type: Optional[str] | None = Field(default=None, max_length=50)  # 热流道类型

    # 状态信息
    status: str = Field(default=MoldStatus.PLANNING, max_length=20)  # 模具状态
    location: str | None = Field(default=None, max_length=100)  # 模具存放位置
    maintenance_cycle: int | None = Field(default=None)  # 维护周期(天)
    last_maintenance_date: Optional[datetime] | None = None  # 上次维护日期

    # 技术参数
    technical_requirements: str | None = Field(default=None)  # 技术要求
    design_files: List[Dict[str, Any]] = Field(
        default=[], sa_type=JSON, description="设计文件列表，包含文件名、路径等信息"
    )

    # 成本信息
    estimated_cost: Optional[Decimal] | None = Field(
        default=None, sa_type=Numeric(12, 2)
    )  # 预估成本
    actual_cost: Optional[Decimal] | None = Field(
        default=None, sa_type=Numeric(12, 2)
    )  # 实际成本

    notes: Optional[str] | None = Field(default=None)  # 备注
    is_active: bool = Field(default=True)  # 是否激活

    # 动态属性字段
    attributes: Dict[str, Any] | None = Field(
        default={}, sa_type=JSON, description="存储动态添加的自定义字段"
    )


# Properties to receive via API on creation
class MoldCreate(MoldBase):
    pass


# Properties to receive via API on update
class MoldUpdate(SQLModel):
    mold_name: Optional[str] | None = Field(default=None, max_length=255)
    mold_type: Optional[str] | None = Field(default=None, max_length=20)
    requirement_level: Optional[str] | None = Field(
        default=None, max_length=20
    )  # 模具要求等级
    planned_delivery_date: Optional[datetime] | None = None
    actual_delivery_date: Optional[datetime] | None = None
    mold_transfer_date: Optional[datetime] | None = None

    cavity_number: Optional[str] | None = None
    mold_size: Optional[str] | None = Field(default=None, max_length=100)
    mold_material: Optional[str] | None = Field(default=None, max_length=100)
    mold_life_shots: Optional[int] | None = None    # 模具寿命
    runner_type: Optional[str] | None = Field(default=None, max_length=50)
    gate_type: Optional[str] | None = Field(default=None, max_length=50)    # 浇口类型
    gate_count: Optional[int] | None = None
    hot_runner_type: Optional[str] | None = Field(default=None, max_length=50)

    status: Optional[str] | None = Field(default=None, max_length=20)
    location: Optional[str] | None = Field(default=None, max_length=100)
    maintenance_cycle: Optional[int] | None = None
    last_maintenance_date: Optional[datetime] | None = None

    technical_requirements: Optional[str] | None = None
    design_files: Optional[List[Dict[str, Any]]] | None = None

    estimated_cost: Optional[Decimal] | None = None
    actual_cost: Optional[Decimal] | None = None

    notes: Optional[str] | None = None
    is_active: Optional[bool] | None = None
    attributes: Optional[Dict[str, Any]] | None = None

    # 关联ID更新
    customer_id: Optional[uuid.UUID] | None = None
    quotation_id: Optional[uuid.UUID] | None = None
    steel_id: Optional[uuid.UUID] | None = None
    plastic_id: Optional[uuid.UUID] | None = None


# Database model
class Mold(MoldBase, table=True):
    __tablename__ = "mold"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    customer_id: uuid.UUID = Field(foreign_key="customer.id")  # 客户ID
    customer: "Customer" = Relationship(back_populates="molds")  # 客户

    quotation_id: Optional[uuid.UUID] = Field(
        default=None, foreign_key="quotation.id"
    )  # 关联的报价单ID
    quotation: Optional["Quotation"] = Relationship(back_populates="molds")  # 报价单

    # 材料关联
    steel_id: Optional[uuid.UUID] = Field(
        default=None, foreign_key="steel.id"
    )  # 钢材ID
    steel: Optional["Steel"] = Relationship()  # 钢材

    plastic_id: Optional[uuid.UUID] = Field(
        default=None, foreign_key="plastic.id"
    )  # 塑料ID
    plastic: Optional["Plastic"] = Relationship()  # 塑料

    # 试模记录关联
    trial_moldings: List["TrialMolding"] = Relationship(
        back_populates="mold"
    )  # 试模记录

    # 产品关联
    products: List["Product"] = Relationship(back_populates="mold")  # 产品列表

    # 开发进度关联
    development_records: List["MoldDevelopment"] = Relationship(
        back_populates="mold"
    )  # 开发进度记录

    # 改模记录关联
    modifications: List["MoldModification"] = Relationship(
        back_populates="mold"
    )  # 改模记录


    created_at: datetime = Field(default_factory=cn_now)  # 创建时间
    updated_at: datetime = Field(default_factory=cn_now)  # 更新时间


# Properties to return via API
class MoldPublic(MoldBase):
    id: uuid.UUID
    customer_id: uuid.UUID
    quotation_id: Optional[uuid.UUID] = None
    steel_id: Optional[uuid.UUID] = None
    plastic_id: Optional[uuid.UUID] = None


class MoldsPublic(SQLModel):
    data: List[MoldPublic]
    count: int


# 用于定义字段模板的模型
class MoldFieldTemplate(FieldTemplate):
    pass


# 用于管理字段模板的响应模型
class MoldFieldTemplatesPublic(FieldTemplatesPublic):
    pass
