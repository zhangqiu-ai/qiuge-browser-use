import uuid
from sqlmodel import Field, SQLModel, Relationship
from typing import Optional, List, Dict, Any, TYPE_CHECKING
from sqlalchemy import JSON
from datetime import datetime

if TYPE_CHECKING:
    from ..user import User
    from .position_type import PositionType

from app.utils.utils import cn_now


# 职务类型
class PositionType:
    DESIGNER = "designer"  # 设计师
    TOOLMAKER = "toolmaker"  # 钳工
    MACHINIST = "machinist"  # 机床操作员
    TRIAL_OPERATOR = "trial_operator"  # 试模员
    QC = "qc"  # 质检员
    SUPERVISOR = "supervisor"  # 主管
    PROJECT_MANAGER = "project_manager"  # 项目经理
    SALES = "sales"  # 销售
    PURCHASER = "purchaser"  # 采购
    WAREHOUSE_KEEPER = "warehouse_keeper"  # 仓管
    ACCOUNTANT = "accountant"  # 会计
    OTHER = "other"  # 其他


# 职务等级
class PositionLevel:
    JUNIOR = "junior"  # 初级
    INTERMEDIATE = "intermediate"  # 中级
    SENIOR = "senior"  # 高级
    EXPERT = "expert"  # 专家
    LEAD = "lead"  # 主管


# 用户职务关联表
class UserPosition(SQLModel, table=True):
    __tablename__ = "user_position"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    user_id: uuid.UUID = Field(foreign_key="user.id")  # 用户ID
    position_id: uuid.UUID = Field(foreign_key="position.id")  # 职务ID
    level: str = Field(max_length=50)  # 职级
    is_primary: bool = Field(default=False)  # 是否主要职务
    start_date: datetime = Field(default_factory=cn_now)  # 任职开始日期
    end_date: Optional[datetime] | None = None  # 任职结束日期
    notes: Optional[str] | None = Field(default=None)  # 备注
    
    # 关联
    user: "User" = Relationship(back_populates="positions")
    position: "Position" = Relationship(back_populates="users")
    
    created_at: datetime = Field(default_factory=cn_now)  # 创建时间
    updated_at: datetime = Field(default_factory=cn_now)  # 更新时间


# 职务基类
class PositionBase(SQLModel):
    name: str = Field(index=True, max_length=100)  # 职务名称
    department: str | None = Field(default=None, max_length=100)  # 所属部门
    description: str | None = Field(default=None)  # 职务描述
    responsibilities: List[str] = Field(default=[], sa_type=JSON)  # 职责列表
    requirements: List[str] = Field(default=[], sa_type=JSON)  # 要求列表
    
    is_active: bool = Field(default=True)  # 是否激活
    notes: Optional[str] | None = Field(default=None)  # 备注
    
    # 动态属性字段
    attributes: Dict[str, Any] | None = Field(
        default={},
        sa_type=JSON,
        description="存储动态添加的自定义字段"
    )
    
    created_at: datetime = Field(default_factory=cn_now)  # 创建时间
    updated_at: datetime = Field(default_factory=cn_now)  # 更新时间


# Properties to receive via API on creation
class PositionCreate(PositionBase):
    type_id: uuid.UUID  # 职务类型ID


# Properties to receive via API on update
class PositionUpdate(SQLModel):
    name: Optional[str] | None = Field(default=None, max_length=100)
    type_id: Optional[uuid.UUID] | None = None
    department: Optional[str] | None = Field(default=None, max_length=100)
    description: Optional[str] | None = None
    responsibilities: Optional[List[str]] | None = None
    requirements: Optional[List[str]] | None = None
    is_active: Optional[bool] | None = None
    notes: Optional[str] | None = None
    attributes: Optional[Dict[str, Any]] | None = None


# Database model
class Position(PositionBase, table=True):
    __tablename__ = "position"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    type_id: uuid.UUID = Field(foreign_key="position_type.id")  # 职务类型ID
    type: "PositionType" = Relationship(back_populates="positions")  # 职务类型
    users: List["UserPosition"] = Relationship(back_populates="position")  # 关联的用户列表


# Properties to return via API
class PositionPublic(PositionBase):
    id: uuid.UUID
    type_id: uuid.UUID


class PositionsPublic(SQLModel):
    data: List[PositionPublic]
    count: int 