import uuid
from sqlmodel import Field, SQLModel, Relationship
from typing import Optional, List, Dict, Any, TYPE_CHECKING
from decimal import Decimal
from sqlalchemy import JSON
from datetime import datetime

if TYPE_CHECKING:
    from ..quotation.quotation import Quotation
    from ..mold.mold import Mold
    from ..project.project import Project

from ..common import FieldTemplate, FieldTemplatesPublic
from app.utils.utils import cn_now


# 试模状态
class TrialMoldingStatus:
    PENDING = "pending"  # 待试模
    IN_PROGRESS = "in_progress"  # 试模中
    COMPLETED = "completed"  # 已完成
    FAILED = "failed"  # 失败


# 试模基类
class TrialMoldingBase(SQLModel):
    trial_number: str = Field(index=True, max_length=50)  # 试模编号
    trial_date: datetime = Field(default_factory=cn_now)  # 试模日期
    machine_number: str = Field(max_length=50)  # 机台编号
    operator: str = Field(max_length=50)  # 试模人员

    plastic_type: str | None = Field(
        default=None, max_length=50, description="塑料类型(PP、PE、ABS等)"
    )  # 塑料类型

    status: str = Field(default=TrialMoldingStatus.PENDING, max_length=20)  # 试模状态

    # 试模参数
    molding_parameters: Dict[str, Any] = Field(
        default={}, sa_type=JSON, description="试模参数，包括：温度、压力、时间等"
    )

    # 试模结果
    defects: List[Dict[str, Any]] = Field(
        default=[], sa_type=JSON, description="缺陷记录列表"
    )

    result_photos: List[Dict[str, Any]] = Field(
        default=[],
        sa_type=JSON,
        description="试模结果照片列表，每个元素包含：{type: 'base64|url', data: '图片数据或URL', name: '文件名', size: '文件大小'}",
    )

    notes: Optional[str] | None = Field(default=None)  # 备注

    # 动态属性字段
    attributes: Dict[str, Any] | None = Field(
        default={}, sa_type=JSON, description="存储动态添加的自定义字段"
    )

    created_at: datetime = Field(default_factory=cn_now)  # 创建时间
    updated_at: datetime = Field(default_factory=cn_now)  # 更新时间


# Properties to receive via API on creation
class TrialMoldingCreate(TrialMoldingBase):
    pass


# Properties to receive via API on update
class TrialMoldingUpdate(SQLModel):
    trial_date: Optional[datetime] | None = None
    machine_number: Optional[str] | None = Field(default=None, max_length=50)
    operator: Optional[str] | None = Field(default=None, max_length=50)
    plastic_type: Optional[str] | None = Field(default=None, max_length=50)
    status: Optional[str] | None = Field(default=None, max_length=20)
    molding_parameters: Optional[Dict[str, Any]] | None = None
    defects: Optional[List[Dict[str, Any]]] | None = None
    result_photos: Optional[List[str]] | None = None
    notes: Optional[str] | None = None
    attributes: Optional[Dict[str, Any]] | None = None
    
    # 关联ID更新
    mold_id: Optional[uuid.UUID] | None = None
    project_id: Optional[uuid.UUID] | None = None
    quotation_id: Optional[uuid.UUID] | None = None


# Database model
class TrialMolding(TrialMoldingBase, table=True):
    __tablename__ = "trial_molding"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    
    # 项目关联
    project_id: uuid.UUID = Field(foreign_key="project.id") # 项目ID
    project: "Project" = Relationship(back_populates="trial_moldings") # 项目

    quotation_id: uuid.UUID = Field(foreign_key="quotation.id")  # 关联的报价单ID
    quotation: "Quotation" = Relationship()
    
    mold_id: uuid.UUID = Field(foreign_key="mold.id")  # 关联的模具ID
    mold: "Mold" = Relationship(back_populates="trial_moldings")  # 模具


# Properties to return via API
class TrialMoldingPublic(TrialMoldingBase):
    id: uuid.UUID
    project_id: uuid.UUID
    quotation_id: uuid.UUID
    mold_id: uuid.UUID


class TrialMoldingsPublic(SQLModel):
    data: List[TrialMoldingPublic]
    count: int


# 用于定义字段模板的模型
class TrialMoldingFieldTemplate(FieldTemplate):
    pass


# 用于管理字段模板的响应模型
class TrialMoldingFieldTemplatesPublic(FieldTemplatesPublic):
    pass
