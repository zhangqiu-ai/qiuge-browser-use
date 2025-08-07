import uuid
from sqlmodel import Field, SQLModel, Relationship
from typing import Optional, List, Dict, Any, TYPE_CHECKING
from decimal import Decimal
from sqlalchemy import JSON, Numeric, TIMESTAMP
from datetime import datetime

if TYPE_CHECKING:
    from ..mold.mold import Mold
    from ..user import User
    from ..mold_development.mold_development import MoldDevelopment
    from ..position.position import Position

from ..common import FieldTemplate, FieldTemplatesPublic
from app.utils.utils import cn_now


# 改模角色类型
class ModificationRoleType:
    DESIGNER = "designer"  # 设计师
    TOOLMAKER = "toolmaker"  # 钳工
    MACHINIST = "machinist"  # 机床操作员
    TRIAL_OPERATOR = "trial_operator"  # 试模员
    QC = "qc"  # 质检员
    SUPERVISOR = "supervisor"  # 主管
    OTHER = "other"  # 其他


# 改模原因类型
class ModificationReasonType:
    DESIGN_CHANGE = "design_change"  # 设计变更
    QUALITY_ISSUE = "quality_issue"  # 质量问题
    OPTIMIZATION = "optimization"  # 优化改善
    WEAR_REPAIR = "wear_repair"  # 磨损修复
    CUSTOMER_REQUEST = "customer_request"  # 客户要求
    OTHER = "other"  # 其他原因


# 改模状态
class ModificationStatus:
    PENDING = "pending"  # 待处理
    APPROVED = "approved"  # 已批准
    IN_PROGRESS = "in_progress"  # 进行中
    COMPLETED = "completed"  # 已完成
    CANCELLED = "cancelled"  # 已取消
    ON_HOLD = "on_hold"  # 暂停


# 负责人关联表
class MoldModificationAssignee(SQLModel, table=True):
    __tablename__ = "mold_modification_assignee"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    modification_id: uuid.UUID = Field(foreign_key="mold_modification.id")  # 改模记录ID
    user_id: uuid.UUID = Field(foreign_key="user.id")  # 用户ID
    position_id: uuid.UUID = Field(foreign_key="position.id")  # 职务ID
    is_primary: bool = Field(default=False)  # 是否主要负责人
    notes: Optional[str] | None = Field(default=None)  # 备注

    # 关联
    modification: "MoldModification" = Relationship(back_populates="assignees")
    user: "User" = Relationship()
    position: "Position" = Relationship()

    created_at: datetime = Field(default_factory=cn_now)  # 创建时间
    updated_at: datetime = Field(default_factory=cn_now)  # 更新时间


# 改模基类
class MoldModificationBase(SQLModel):
    modification_number: str = Field(index=True, max_length=50)  # 改模编号
    reason_type: str = Field(max_length=50)  # 改模原因类型
    reason_description: str  # 具体原因描述

    # 改模内容
    modification_details: List[Dict[str, Any]] = Field(
        default=[],
        sa_type=JSON,
        description="改模详细内容列表，每项包含：修改部位、修改内容、技术要求等",
    )

    # 时间信息
    planned_start_date: Optional[datetime] = Field(default=None, sa_type=TIMESTAMP(timezone=True))
    planned_end_date: Optional[datetime] = Field(default=None, sa_type=TIMESTAMP(timezone=True))
    actual_start_date: Optional[datetime] = Field(default=None, sa_type=TIMESTAMP(timezone=True))
    actual_end_date: Optional[datetime] = Field(default=None, sa_type=TIMESTAMP(timezone=True))

    # 成本信息
    estimated_cost: Optional[Decimal] | None = Field(
        default=None, sa_type=Numeric(12, 2)
    )  # 预估成本
    actual_cost: Optional[Decimal] | None = Field(
        default=None, sa_type=Numeric(12, 2)
    )  # 实际成本

    # 状态信息
    status: str = Field(default=ModificationStatus.PENDING, max_length=20)  # 改模状态
    priority: int = Field(default=0)  # 优先级(0-9)，数字越大优先级越高

    # 验证信息
    verification_method: str | None = Field(default=None)  # 验证方法
    verification_result: Dict[str, Any] | None = Field(
        default=None, sa_type=JSON, description="验证结果，包含：测试数据、检验报告等"
    )

    # 文件记录
    attachments: List[Dict[str, Any]] = Field(
        default=[], sa_type=JSON, description="附件列表，包含：图纸、照片、报告等"
    )

    notes: Optional[str] | None = Field(default=None)  # 备注
    
    # 主要负责人ID (简化字段，用于快速查询和显示)
    assigned_to_id: Optional[uuid.UUID] | None = Field(
        default=None, foreign_key="user.id", description="主要负责人ID"
    )

    # 动态属性字段
    attributes: Dict[str, Any] | None = Field(
        default={}, sa_type=JSON, description="存储动态添加的自定义字段"
    )


# Properties to receive via API on creation
class MoldModificationCreate(MoldModificationBase):
    mold_id: uuid.UUID
    development_id: Optional[uuid.UUID] = None
    assigned_to_id: Optional[uuid.UUID] = None


# Properties to receive via API on update
class MoldModificationUpdate(SQLModel):
    reason_type: Optional[str] | None = Field(default=None, max_length=50)
    reason_description: Optional[str] | None = None
    modification_details: Optional[List[Dict[str, Any]]] | None = None
    planned_start_date: Optional[datetime] | None = None
    planned_end_date: Optional[datetime] | None = None
    actual_start_date: Optional[datetime] | None = None
    actual_end_date: Optional[datetime] | None = None
    estimated_cost: Optional[Decimal] | None = None
    actual_cost: Optional[Decimal] | None = None
    status: Optional[str] | None = Field(default=None, max_length=20)
    priority: Optional[int] | None = None
    verification_method: Optional[str] | None = None
    verification_result: Optional[Dict[str, Any]] | None = None
    attachments: Optional[List[Dict[str, Any]]] | None = None
    notes: Optional[str] | None = None
    attributes: Optional[Dict[str, Any]] | None = None
    assigned_to_id: Optional[uuid.UUID] | None = None

    # 关联ID更新
    development_id: Optional[uuid.UUID] | None = None


# 负责人分配请求模型
class AssigneeCreate(SQLModel):
    user_id: uuid.UUID
    position_id: uuid.UUID
    is_primary: bool = False
    notes: Optional[str] | None = None


# 负责人分配更新模型
class AssigneeUpdate(SQLModel):
    position_id: Optional[uuid.UUID] | None = None
    is_primary: Optional[bool] | None = None
    notes: Optional[str] | None = None


# Database model
class MoldModification(MoldModificationBase, table=True):
    __tablename__ = "mold_modification"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)

    # 模具关联
    mold_id: uuid.UUID = Field(foreign_key="mold.id")  # 模具ID
    mold: "Mold" = Relationship(back_populates="modifications")  # 模具

    # 主要负责人关联
    assigned_to: Optional["User"] = Relationship(
        sa_relationship_kwargs={"foreign_keys": "[MoldModification.assigned_to_id]"}
    )
    
    # 负责人关联（多对多）
    assignees: List["MoldModificationAssignee"] = Relationship(
        back_populates="modification"
    )

    # 开发进度关联（如果改模是开发过程中的一部分）
    development_id: Optional[uuid.UUID] = Field(
        default=None, foreign_key="mold_development.id"
    )  # 开发进度ID
    development: Optional["MoldDevelopment"] = Relationship(
        back_populates="modifications"
    )  # 开发进度

    created_at: datetime = Field(default_factory=cn_now, sa_type=TIMESTAMP(timezone=True))  # 创建时间
    updated_at: datetime = Field(default_factory=cn_now, sa_type=TIMESTAMP(timezone=True))  # 更新时间


# Properties to return via API
class AssigneePublic(SQLModel):
    id: uuid.UUID
    user_id: uuid.UUID
    position_id: uuid.UUID
    is_primary: bool
    notes: Optional[str] | None = None
    created_at: datetime
    updated_at: datetime


class MoldModificationPublic(MoldModificationBase):
    id: uuid.UUID
    mold_id: uuid.UUID
    development_id: Optional[uuid.UUID] = None
    assigned_to_id: Optional[uuid.UUID] = None
    assignees: List[AssigneePublic] = Field(default_factory=list)


class MoldModificationsPublic(SQLModel):
    data: List[MoldModificationPublic]
    count: int


# 用于定义字段模板的模型
class MoldModificationFieldTemplate(FieldTemplate):
    pass


# 用于管理字段模板的响应模型
class MoldModificationFieldTemplatesPublic(FieldTemplatesPublic):
    pass
