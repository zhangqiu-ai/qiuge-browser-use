import uuid
from typing import Optional, List, Dict, Any, TYPE_CHECKING
from datetime import datetime

from sqlalchemy import JSON, TIMESTAMP
from sqlmodel import Field, Relationship, SQLModel

from app.utils.utils import cn_now
from ..common import FieldTemplate, FieldTemplatesPublic

if TYPE_CHECKING:
    from ..mold.mold import Mold
    from ..product.product import Product
    from ..user import User


# 任务状态
class PersonalTaskStatus:
    IN_PROGRESS = "in_progress"  # 进行中
    PENDING = "pending"  # 等待中
    PAUSED = "paused"  # 暂停中
    COMPLETED = "completed"  # 完成
    DISCARDED = "discarded"  # 废弃
    OTHER = "other"  # 其它


# 产品更新状态
class ProductUpdateStatus:
    UPDATED = "updated"  # 已更新
    NOT_REQUIRED = "not_required"  # 无需更新
    PENDING = "pending"  # 待更新


# 图纸上传状态
class DrawingUploadStatus:
    PENDING = "pending"  # 待上传
    UPLOADED = "uploaded"  # 已上传


class PersonalTaskBase(SQLModel):
    # 时间与内容
    accepted_at: datetime = Field(
        sa_type=TIMESTAMP(timezone=True), description="接手时间"
    )
    required_completion_at: Optional[datetime] = Field(
        default=None, sa_type=TIMESTAMP(timezone=True), description="要求完成时间"
    )
    planned_completion_at: Optional[datetime] = Field(
        default=None, sa_type=TIMESTAMP(timezone=True), description="计划完成时间"
    )
    actual_completion_at: Optional[datetime] = Field(
        default=None, sa_type=TIMESTAMP(timezone=True), description="实际完成时间"
    )
    task_content: str = Field(max_length=2000, description="任务内容")

    # 状态字段
    status: str = Field(default=PersonalTaskStatus.IN_PROGRESS, max_length=32)
    images: List[Dict[str, Any]] = Field(
        default=[], 
        sa_type=JSON, 
        description="图片列表，格式：[{name: str, base64: str, type: str, size: int, upload_time: str}]"
    )
    product_update_status: str = Field(
        max_length=32, description="是否更新产品（已更新、无需更新、待更新）"
    )
    drawing_upload_status: str = Field(
        default=DrawingUploadStatus.PENDING,
        max_length=32,
        description="是否上传图纸（待上传、已上传）",
    )


class PersonalTaskCreate(PersonalTaskBase):
    # 关联字段
    mold_id: Optional[uuid.UUID] = None
    product_id: Optional[uuid.UUID] = None
    assigned_to_id: Optional[uuid.UUID] = None
    handover_user_id: Optional[uuid.UUID] = None


class PersonalTaskUpdate(SQLModel):
    # 关联字段
    mold_id: Optional[uuid.UUID] = None
    product_id: Optional[uuid.UUID] = None
    assigned_to_id: Optional[uuid.UUID] = None
    handover_user_id: Optional[uuid.UUID] = None

    # 时间与内容
    accepted_at: Optional[datetime] = None
    required_completion_at: Optional[datetime] = None
    planned_completion_at: Optional[datetime] = None
    actual_completion_at: Optional[datetime] = None
    task_content: Optional[str] = None

    status: Optional[str] = None
    images: Optional[List[Dict[str, Any]]] = None
    product_update_status: Optional[str] = None
    drawing_upload_status: Optional[str] = None


class PersonalTask(PersonalTaskBase, table=True):
    __tablename__ = "personal_task"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)

    # 关系
    mold_id: Optional[uuid.UUID] = Field(default=None, foreign_key="mold.id")
    mold: Optional["Mold"] = Relationship(back_populates="personal_tasks")

    product_id: Optional[uuid.UUID] = Field(default=None, foreign_key="product.id")
    product: Optional["Product"] = Relationship(back_populates="personal_tasks")

    assigned_to_id: Optional[uuid.UUID] = Field(default=None, foreign_key="user.id")
    assigned_to: Optional["User"] = Relationship(
        sa_relationship_kwargs={"foreign_keys": "[PersonalTask.assigned_to_id]"}
    )

    handover_user_id: Optional[uuid.UUID] = Field(default=None, foreign_key="user.id")
    handover_user: Optional["User"] = Relationship(
        sa_relationship_kwargs={"foreign_keys": "[PersonalTask.handover_user_id]"}
    )

    created_at: datetime = Field(
        default_factory=cn_now, sa_type=TIMESTAMP(timezone=True)
    )
    updated_at: datetime = Field(
        default_factory=cn_now, sa_type=TIMESTAMP(timezone=True)
    )


class PersonalTaskPublic(PersonalTaskBase):
    id: uuid.UUID
    mold_id: Optional[uuid.UUID] = None
    product_id: Optional[uuid.UUID] = None
    assigned_to_id: Optional[uuid.UUID] = None
    handover_user_id: Optional[uuid.UUID] = None
    created_at: datetime
    updated_at: datetime


class PersonalTasksPublic(SQLModel):
    data: List[PersonalTaskPublic]
    count: int


class PersonalTaskFieldTemplate(FieldTemplate):
    pass


class PersonalTaskFieldTemplatesPublic(FieldTemplatesPublic):
    pass
