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
    from .job_task_log import JobTaskLog
    from .job_task_user_state import JobTaskUserState
    from ..chat.chat_message import ChatMessage


# 任务状态
class JobTaskStatus:
    IN_PROGRESS = "in_progress"  # 进行中
    PENDING = "pending"  # 等待中
    PAUSED = "paused"  # 暂停中
    COMPLETED = "completed"  # 完成
    ARCHIVED = "archived"  # 已归档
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


# 任务优先级
class JobTaskPriority:
    LOW = "low"  # 低
    MEDIUM = "medium"  # 中
    HIGH = "high"  # 高
    URGENT = "urgent"  # 紧急


class JobTaskBase(SQLModel):
    # 基本信息
    title: str = Field(max_length=200, description="任务标题")
    task_content: str = Field(max_length=2000, description="任务内容")
    priority: str = Field(default=JobTaskPriority.MEDIUM, max_length=32, description="任务优先级")
    notes: Optional[str] = Field(default=None, max_length=5000, description="备注")
    
    # 层级结构字段
    task_level: int = Field(default=0, description="任务层级深度，0为顶级任务")
    task_order: int = Field(default=0, description="同级任务的排序序号")

    # 时间与内容
    accepted_at: Optional[datetime] = Field(
        default=None, sa_type=TIMESTAMP(timezone=True), description="接手时间"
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

    # 状态字段
    status: str = Field(default=JobTaskStatus.IN_PROGRESS, max_length=32)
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


class JobTaskCreate(JobTaskBase):
    # 关联字段
    mold_id: Optional[uuid.UUID] = None
    product_id: Optional[uuid.UUID] = None
    assigned_to_id: Optional[uuid.UUID] = None
    handover_user_id: Optional[uuid.UUID] = None
    parent_task_id: Optional[uuid.UUID] = None


class JobTaskUpdate(SQLModel):
    # 关联字段
    mold_id: Optional[uuid.UUID] = None
    product_id: Optional[uuid.UUID] = None
    assigned_to_id: Optional[uuid.UUID] = None
    handover_user_id: Optional[uuid.UUID] = None
    parent_task_id: Optional[uuid.UUID] = None

    # 基本信息
    title: Optional[str] = None
    task_content: Optional[str] = None
    priority: Optional[str] = None
    notes: Optional[str] = None
    task_level: Optional[int] = None
    task_order: Optional[int] = None

    # 时间与内容
    accepted_at: Optional[datetime] = None
    required_completion_at: Optional[datetime] = None
    planned_completion_at: Optional[datetime] = None
    actual_completion_at: Optional[datetime] = None

    status: Optional[str] = None
    images: Optional[List[Dict[str, Any]]] = None
    product_update_status: Optional[str] = None
    drawing_upload_status: Optional[str] = None


class JobTask(JobTaskBase, table=True):
    __tablename__ = "job_task"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)

    # 父子任务关系
    parent_task_id: Optional[uuid.UUID] = Field(default=None, foreign_key="job_task.id")
    parent_task: Optional["JobTask"] = Relationship(
        back_populates="sub_tasks",
        sa_relationship_kwargs={"remote_side": "JobTask.id"}
    )
    sub_tasks: List["JobTask"] = Relationship(back_populates="parent_task")

    # 关系
    created_by_id: Optional[uuid.UUID] = Field(default=None, foreign_key="user.id")
    mold_id: Optional[uuid.UUID] = Field(default=None, foreign_key="mold.id")
    mold: Optional["Mold"] = Relationship(back_populates="job_tasks")

    product_id: Optional[uuid.UUID] = Field(default=None, foreign_key="product.id")
    product: Optional["Product"] = Relationship(back_populates="job_tasks")

    assigned_to_id: Optional[uuid.UUID] = Field(default=None, foreign_key="user.id")
    assigned_to: Optional["User"] = Relationship(
        sa_relationship_kwargs={"foreign_keys": "[JobTask.assigned_to_id]"}
    )

    handover_user_id: Optional[uuid.UUID] = Field(default=None, foreign_key="user.id")
    handover_user: Optional["User"] = Relationship(
        sa_relationship_kwargs={"foreign_keys": "[JobTask.handover_user_id]"}
    )

    created_at: datetime = Field(
        default_factory=cn_now, sa_type=TIMESTAMP(timezone=True)
    )
    updated_at: datetime = Field(
        default_factory=cn_now, sa_type=TIMESTAMP(timezone=True)
    )

    # 新的关系
    logs: List["JobTaskLog"] = Relationship(back_populates="task", cascade_delete=True)
    user_states: List["JobTaskUserState"] = Relationship(back_populates="task", cascade_delete=True)
    chat_messages: List["ChatMessage"] = Relationship(back_populates="task")

    def get_task_tree(self) -> Dict[str, Any]:
        """获取任务的树形结构"""
        task_dict = {
            "id": str(self.id),
            "title": self.title,
            "task_content": self.task_content,
            "priority": self.priority,
            "status": self.status,
            "task_level": self.task_level,
            "task_order": self.task_order,
            "parent_task_id": str(self.parent_task_id) if self.parent_task_id else None,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "sub_tasks": []
        }
        
        # 递归添加子任务
        if self.sub_tasks:
            task_dict["sub_tasks"] = [
                sub_task.get_task_tree() for sub_task in 
                sorted(self.sub_tasks, key=lambda x: x.task_order)
            ]
        
        return task_dict
    
    def update_task_level(self, new_level: int):
        """更新任务及其子任务的层级"""
        self.task_level = new_level
        # 递归更新子任务层级
        for sub_task in self.sub_tasks:
            sub_task.update_task_level(new_level + 1)
    
    def move_to_parent(self, new_parent_id: Optional[uuid.UUID], new_order: int = 0):
        """移动任务到新的父任务下"""
        self.parent_task_id = new_parent_id
        self.task_order = new_order
        
        # 更新层级
        if new_parent_id is None:
            self.update_task_level(0)
        else:
            # 需要在调用方确保parent_task已加载
            if self.parent_task:
                self.update_task_level(self.parent_task.task_level + 1)
    
    def get_all_descendant_ids(self) -> List[uuid.UUID]:
        """获取所有后代任务的ID（防止循环引用）"""
        descendant_ids = []
        for sub_task in self.sub_tasks:
            descendant_ids.append(sub_task.id)
            descendant_ids.extend(sub_task.get_all_descendant_ids())
        return descendant_ids


class JobTaskPublic(JobTaskBase):
    id: uuid.UUID
    created_by_id: Optional[uuid.UUID] = None
    parent_task_id: Optional[uuid.UUID] = None
    mold_id: Optional[uuid.UUID] = None
    product_id: Optional[uuid.UUID] = None
    assigned_to_id: Optional[uuid.UUID] = None
    handover_user_id: Optional[uuid.UUID] = None
    created_at: datetime
    updated_at: datetime


# 专门用于树形结构的公共模型
class JobTaskTreeNode(JobTaskPublic):
    sub_tasks: List["JobTaskTreeNode"] = Field(default_factory=list)

    model_config = {
        "arbitrary_types_allowed": True
    }


# 任务移动请求模型
class JobTaskMoveRequest(SQLModel):
    parent_task_id: Optional[uuid.UUID] = None
    new_order: int = 0


# 树形结构的任务列表
class JobTaskTreePublic(SQLModel):
    data: List[JobTaskTreeNode]
    count: int


class JobTasksPublic(SQLModel):
    data: List[JobTaskPublic]
    count: int


class JobTaskFieldTemplate(FieldTemplate):
    pass


class JobTaskFieldTemplatesPublic(FieldTemplatesPublic):
    pass
