import uuid
from sqlmodel import Field, SQLModel, Relationship
from typing import Optional, List, Dict, Any, TYPE_CHECKING
from datetime import datetime
from sqlalchemy import JSON, TIMESTAMP

if TYPE_CHECKING:
    from ..mold.mold import Mold
    from ..user import User
    from ..mold_modification.mold_modification import MoldModification
    from ..project.project import Project

from ..common import FieldTemplate, FieldTemplatesPublic
from app.utils.utils import cn_now


# 开发阶段
class DevelopmentStage:
    DESIGN = "design"  # 设计阶段
    DESIGN_REVIEW = "design_review"  # 设计评审
    MATERIAL_PREPARATION = "material_preparation"  # 材料准备
    ROUGH_MACHINING = "rough_machining"  # 粗加工
    FINE_MACHINING = "fine_machining"  # 精加工
    HEAT_TREATMENT = "heat_treatment"  # 热处理
    ASSEMBLY = "assembly"  # 装配
    TRIAL_PREPARATION = "trial_preparation"  # 试模准备
    TRIAL = "trial"  # 试模
    MODIFICATION = "modification"  # 修改
    ACCEPTANCE = "acceptance"  # 验收


# 开发状态
class DevelopmentStatus:
    NOT_STARTED = "not_started"  # 未开始
    IN_PROGRESS = "in_progress"  # 进行中
    DELAYED = "delayed"  # 延期
    BLOCKED = "blocked"  # 阻塞
    COMPLETED = "completed"  # 已完成


# 开发进度基类
class MoldDevelopmentBase(SQLModel):
    stage: str = Field(max_length=50)  # 开发阶段
    status: str = Field(default=DevelopmentStatus.NOT_STARTED, max_length=50)  # 状态

    # 计划日期
    planned_start_date: Optional[datetime] = Field(
        default=None, sa_type=TIMESTAMP(timezone=True)
    )
    planned_end_date: Optional[datetime] = Field(
        default=None, sa_type=TIMESTAMP(timezone=True)
    )

    # 实际日期
    actual_start_date: Optional[datetime] = Field(
        default=None, sa_type=TIMESTAMP(timezone=True)
    )
    actual_end_date: Optional[datetime] = Field(
        default=None, sa_type=TIMESTAMP(timezone=True)
    )

    # 进度信息
    progress: int = Field(default=0)  # 进度百分比
    delay_days: int = Field(default=0)  # 延期天数

    # 问题跟踪
    issues: List[Dict[str, Any]] = Field(
        default=[],
        sa_type=JSON,
        description="问题列表，每个问题包含：描述、严重程度、状态、解决方案等",
    )

    # 文件记录
    attachments: List[Dict[str, Any]] = Field(
        default=[], sa_type=JSON, description="附件列表，包含：文件名、类型、URL等"
    )

    notes: Optional[str] | None = Field(default=None)  # 备注

    # 动态属性字段
    attributes: Dict[str, Any] | None = Field(
        default={}, sa_type=JSON, description="存储动态添加的自定义字段"
    )


# Properties to receive via API on creation
class MoldDevelopmentCreate(MoldDevelopmentBase):
    mold_id: uuid.UUID
    project_id: uuid.UUID
    assigned_to_id: Optional[uuid.UUID] = None


# Properties to receive via API on update
class MoldDevelopmentUpdate(SQLModel):
    stage: Optional[str] | None = Field(default=None, max_length=50)
    status: Optional[str] | None = None
    planned_start_date: Optional[datetime] | None = None
    planned_end_date: Optional[datetime] | None = None
    actual_start_date: Optional[datetime] | None = None
    actual_end_date: Optional[datetime] | None = None
    progress: Optional[int] | None = None
    delay_days: Optional[int] | None = None
    issues: Optional[List[Dict[str, Any]]] | None = None
    attachments: Optional[List[Dict[str, Any]]] | None = None
    notes: Optional[str] | None = None
    attributes: Optional[Dict[str, Any]] | None = None

    # 关联ID更新
    assigned_to_id: Optional[uuid.UUID] | None = None
    mold_id: Optional[uuid.UUID] | None = None
    project_id: Optional[uuid.UUID] | None = None


# Database model
class MoldDevelopment(MoldDevelopmentBase, table=True):
    __tablename__ = "mold_development"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)

    # 模具关联
    mold_id: uuid.UUID = Field(foreign_key="mold.id")  # 模具ID
    mold: "Mold" = Relationship(back_populates="development_records")  # 模具

    # 项目关联
    project_id: uuid.UUID = Field(foreign_key="project.id")  # 项目ID
    project: "Project" = Relationship(back_populates="mold_developments")  # 项目

    # 负责人关联
    assigned_to_id: Optional[uuid.UUID] = Field(
        default=None, foreign_key="user.id"
    )  # 负责人ID
    assigned_to: Optional["User"] = Relationship()  # 负责人

    # 改模记录关联
    modifications: List["MoldModification"] = Relationship(
        back_populates="development"
    )  # 改模记录

    created_at: datetime = Field(
        default_factory=cn_now, sa_type=TIMESTAMP(timezone=True)
    )  # 创建时间
    updated_at: datetime = Field(
        default_factory=cn_now, sa_type=TIMESTAMP(timezone=True)
    )  # 更新时间


# Properties to return via API
class MoldDevelopmentPublic(MoldDevelopmentBase):
    id: uuid.UUID
    mold_id: uuid.UUID
    project_id: uuid.UUID
    assigned_to_id: Optional[uuid.UUID] = None


class MoldDevelopmentsPublic(SQLModel):
    data: List[MoldDevelopmentPublic]
    count: int


# 用于定义字段模板的模型
class MoldDevelopmentFieldTemplate(FieldTemplate):
    pass


# 用于管理字段模板的响应模型
class MoldDevelopmentFieldTemplatesPublic(FieldTemplatesPublic):
    pass
