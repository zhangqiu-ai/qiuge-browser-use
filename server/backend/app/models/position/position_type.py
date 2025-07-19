import uuid
from sqlmodel import Field, SQLModel, Relationship
from typing import Optional, List, Dict, Any, TYPE_CHECKING
from sqlalchemy import JSON
from datetime import datetime

if TYPE_CHECKING:
    from .position import Position

from app.utils.utils import cn_now


# 职务类型基类
class PositionTypeBase(SQLModel):
    code: str = Field(index=True, max_length=50)  # 职务类型代码
    name: str = Field(max_length=100)  # 职务类型名称
    category: str = Field(max_length=50)  # 分类(如:技术类、管理类、销售类等)
    description: Optional[str] | None = Field(default=None)  # 描述
    is_system: bool = Field(default=False)  # 是否系统预设
    is_active: bool = Field(default=True)  # 是否激活
    sort_order: int = Field(default=0)  # 排序号
    parent_id: Optional[uuid.UUID] = Field(
        default=None, foreign_key="position_type.id"
    )  # 父级ID，用于构建层级关系

    # 动态属性
    attributes: Dict[str, Any] = Field(
        default={}, sa_type=JSON, description="存储动态添加的自定义字段"
    )


# Properties to receive via API on creation
class PositionTypeCreate(PositionTypeBase):
    pass


# Properties to receive via API on update
class PositionTypeUpdate(SQLModel):
    name: Optional[str] | None = Field(default=None, max_length=100)
    category: Optional[str] | None = Field(default=None, max_length=50)
    description: Optional[str] | None = None
    is_active: Optional[bool] | None = None
    sort_order: Optional[int] | None = None
    parent_id: Optional[uuid.UUID] | None = None
    attributes: Optional[Dict[str, Any]] | None = None


# Database model
class PositionType(PositionTypeBase, table=True):
    __tablename__ = "position_type"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    parent: Optional["PositionType"] = Relationship(
        back_populates="children",
        sa_relationship_kwargs={
            "remote_side": "PositionType.id",
            "primaryjoin": "PositionType.id == PositionType.parent_id",
        },
    )
    children: List["PositionType"] = Relationship(back_populates="parent")
    positions: List["Position"] = Relationship(back_populates="type")

    created_at: datetime = Field(default_factory=cn_now)
    updated_at: datetime = Field(default_factory=cn_now)


# Properties to return via API
class PositionTypePublic(PositionTypeBase):
    id: uuid.UUID


# Properties to return via API with hierarchy
class PositionTypeWithChildren(PositionTypeBase):
    id: uuid.UUID
    children: List["PositionTypeWithChildren"] = []


class PositionTypesPublic(SQLModel):
    data: List[PositionTypePublic]
    count: int


# 预设职务类型
DEFAULT_POSITION_TYPES = [
    {
        "code": "designer",
        "name": "设计师",
        "category": "technical",
        "is_system": True,
        "sort_order": 10,
    },
    {
        "code": "toolmaker",
        "name": "钳工",
        "category": "technical",
        "is_system": True,
        "sort_order": 20,
    },
    {
        "code": "machinist",
        "name": "机床操作员",
        "category": "technical",
        "is_system": True,
        "sort_order": 30,
    },
    {
        "code": "trial_operator",
        "name": "试模员",
        "category": "technical",
        "is_system": True,
        "sort_order": 40,
    },
    {
        "code": "qc",
        "name": "质检员",
        "category": "technical",
        "is_system": True,
        "sort_order": 50,
    },
    {
        "code": "supervisor",
        "name": "主管",
        "category": "management",
        "is_system": True,
        "sort_order": 60,
    },
    {
        "code": "project_manager",
        "name": "项目经理",
        "category": "management",
        "is_system": True,
        "sort_order": 70,
    },
    {
        "code": "sales",
        "name": "销售",
        "category": "sales",
        "is_system": True,
        "sort_order": 80,
    },
    {
        "code": "purchaser",
        "name": "采购",
        "category": "management",
        "is_system": True,
        "sort_order": 90,
    },
    {
        "code": "warehouse_keeper",
        "name": "仓管",
        "category": "logistics",
        "is_system": True,
        "sort_order": 100,
    },
]
