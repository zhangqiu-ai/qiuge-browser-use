import uuid
from sqlmodel import Field, SQLModel, Relationship
from typing import Optional, List, Dict, Any, TYPE_CHECKING
from datetime import datetime
from sqlalchemy import JSON, TIMESTAMP

if TYPE_CHECKING:
    from ..customer.customer import Customer
    from ..quotation.quotation import Quotation
    from ..user import User
    from ..mold_development.mold_development import MoldDevelopment
    from ..mold_modification.mold_modification import MoldModification
    from ..trial_molding.trial_molding import TrialMolding
    from ..product.product import Product
    from ..mold.mold import Mold

from app.utils.utils import cn_now


class ProjectStatus:
    PLANNING = "planning"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"
    ON_HOLD = "on_hold"
    CANCELLED = "cancelled"


class ProjectType:
    NEW_MOLD = "new_mold"
    MODIFICATION = "modification"
    ENGINEERING_CHANGE = "engineering_change"
    TRIAL = "trial"


# Project base model
class ProjectBase(SQLModel):
    project_number: str = Field(index=True, unique=True, max_length=50)
    name: str = Field(max_length=255)
    project_type: str = Field(max_length=50)
    status: str = Field(default=ProjectStatus.PLANNING, max_length=50)
    description: Optional[str] = None

    planned_start_date: Optional[datetime] = Field(
        default=None, sa_type=TIMESTAMP(timezone=True)
    )
    planned_end_date: Optional[datetime] = Field(
        default=None, sa_type=TIMESTAMP(timezone=True)
    )
    actual_start_date: Optional[datetime] = Field(
        default=None, sa_type=TIMESTAMP(timezone=True)
    )
    actual_end_date: Optional[datetime] = Field(
        default=None, sa_type=TIMESTAMP(timezone=True)
    )

    # 关联的产品ID列表
    product_ids: Optional[List[str]] = Field(
        default=None, sa_type=JSON, description="关联的产品ID列表"
    )
    
    # 关联的模具ID列表
    mold_ids: Optional[List[str]] = Field(
        default=None, sa_type=JSON, description="关联的模具ID列表"
    )

    attributes: Dict[str, Any] = Field(
        default={}, sa_type=JSON, description="存储动态添加的自定义字段"
    )


# Properties to receive on creation
class ProjectCreate(ProjectBase):
    customer_id: uuid.UUID
    quotation_id: Optional[uuid.UUID] = None
    manager_id: Optional[uuid.UUID] = None


# Properties to receive on update
class ProjectUpdate(SQLModel):
    name: Optional[str] = None
    project_type: Optional[str] = None
    status: Optional[str] = None
    description: Optional[str] = None
    planned_start_date: Optional[datetime] = None
    planned_end_date: Optional[datetime] = None
    actual_start_date: Optional[datetime] = None
    actual_end_date: Optional[datetime] = None
    manager_id: Optional[uuid.UUID] = None
    product_ids: Optional[List[str]] = None
    mold_ids: Optional[List[str]] = None
    attributes: Optional[Dict[str, Any]] = None


# Database model
class Project(ProjectBase, table=True):
    __tablename__ = "project"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)

    customer_id: uuid.UUID = Field(foreign_key="customer.id")
    customer: "Customer" = Relationship(back_populates="projects")

    manager_id: Optional[uuid.UUID] = Field(default=None, foreign_key="user.id")
    manager: Optional["User"] = Relationship()

    quotation_id: Optional[uuid.UUID] = Field(default=None, foreign_key="quotation.id")
    quotation: Optional["Quotation"] = Relationship(back_populates="projects")

    # Relationships to other parts of the project lifecycle
    mold_developments: List["MoldDevelopment"] = Relationship(back_populates="project")
    mold_modifications: List["MoldModification"] = Relationship(
        back_populates="project"
    )
    trial_moldings: List["TrialMolding"] = Relationship(back_populates="project")

    created_at: datetime = Field(
        default_factory=cn_now, sa_type=TIMESTAMP(timezone=True)
    )
    updated_at: datetime = Field(
        default_factory=cn_now, sa_type=TIMESTAMP(timezone=True)
    )


# Properties to return via API
class ProjectPublic(ProjectBase):
    id: uuid.UUID
    customer_id: uuid.UUID
    manager_id: Optional[uuid.UUID]
    quotation_id: Optional[uuid.UUID]


class ProjectsPublic(SQLModel):
    data: List[ProjectPublic]
    count: int
