import uuid
from sqlmodel import Field, Relationship, SQLModel
from sqlalchemy import JSON, TIMESTAMP, Text
from typing import Dict, Optional, Any, TYPE_CHECKING
from datetime import datetime
from app.utils.utils import cn_now

if TYPE_CHECKING:
    from .user import User


class TaskTemplateBase(SQLModel):
    """任务模板基础模型"""

    name: str = Field(max_length=100, description="模板名称")
    description: Optional[str] = Field(
        default=None, max_length=500, description="模板描述"
    )
    category: str = Field(max_length=50, description="模板分类")
    module_type: str = Field(
        max_length=50, description="模块类型 (job_task, project, etc.)"
    )
    template_data: Dict[str, Any] = Field(
        sa_type=JSON, description="模板数据（JSON格式）"
    )
    is_system: bool = Field(default=False, description="是否为系统模板")
    is_active: bool = Field(default=True, description="是否启用")


class TaskTemplateCreate(TaskTemplateBase):
    """创建任务模板"""

    pass


class TaskTemplateUpdate(SQLModel):
    """更新任务模板"""

    name: Optional[str] = Field(default=None, max_length=100, description="模板名称")
    description: Optional[str] = Field(
        default=None, max_length=500, description="模板描述"
    )
    category: Optional[str] = Field(default=None, max_length=50, description="模板分类")
    template_data: Optional[Dict[str, Any]] = Field(
        default=None, sa_type=JSON, description="模板数据（JSON格式）"
    )
    is_active: Optional[bool] = Field(default=None, description="是否启用")


class TaskTemplate(TaskTemplateBase, table=True):
    """任务模板数据库模型"""

    __tablename__ = "task_template"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    created_by_id: Optional[uuid.UUID] = Field(
        default=None, foreign_key="user.id", description="创建者ID"
    )
    created_at: datetime = Field(
        default_factory=cn_now, sa_type=TIMESTAMP(timezone=True)
    )
    updated_at: datetime = Field(
        default_factory=cn_now, sa_type=TIMESTAMP(timezone=True)
    )

    # 关系
    created_by: Optional["User"] = Relationship(back_populates="created_task_templates")


class TaskTemplatePublic(TaskTemplateBase):
    """任务模板公开模型"""

    id: uuid.UUID
    created_by_id: Optional[uuid.UUID]
    created_at: datetime
    updated_at: datetime


class TaskTemplatesPublic(SQLModel):
    """任务模板列表公开模型"""

    data: list[TaskTemplatePublic]
    count: int


class TaskTemplateQuery(SQLModel):
    """任务模板查询参数"""

    page: int = Field(default=1, ge=1, description="页码")
    size: int = Field(default=20, ge=1, le=100, description="每页数量")
    category: Optional[str] = Field(default=None, description="模板分类")
    module_type: Optional[str] = Field(default=None, description="模块类型")
    is_system: Optional[bool] = Field(default=None, description="是否为系统模板")
    is_active: Optional[bool] = Field(default=None, description="是否启用")
    search: Optional[str] = Field(default=None, description="搜索关键词")


class RestoreDefaultTemplatesRequest(SQLModel):
    """恢复默认模板请求"""

    module_type: str = Field(description="模块类型")
    confirm: bool = Field(default=False, description="确认恢复")


# 模板分类常量
class TemplateCategory:
    """模板分类常量"""

    MOLD_DESIGN = "模具设计"
    PRODUCT_DESIGN = "产品设计"
    PROJECT_MANAGEMENT = "项目管理"
    QUALITY_CONTROL = "质量控制"


# 模块类型常量
class ModuleType:
    """模块类型常量"""

    JOB_TASK = "job_task"
    PROJECT = "project"
    MOLD = "mold"
    PRODUCT = "product"


# 默认的任务模板数据
DEFAULT_JOB_TASK_TEMPLATES = [
    # 模具设计类模板
    {
        "name": "3D设计",
        "description": "模具3D建模设计任务",
        "category": TemplateCategory.MOLD_DESIGN,
        "module_type": ModuleType.JOB_TASK,
        "template_data": {
            "title": "3D设计",
            "task_content": "根据产品要求进行模具3D建模设计，包括结构设计和细节优化",
            "priority": "high",
            "status": "pending",
            "product_update_status": "pending",
            "drawing_upload_status": "pending",
        },
        "is_system": True,
    },
    {
        "name": "2D出图",
        "description": "根据3D模型生成2D工程图",
        "category": TemplateCategory.MOLD_DESIGN,
        "module_type": ModuleType.JOB_TASK,
        "template_data": {
            "title": "2D出图",
            "task_content": "基于3D模型制作详细的2D工程图纸，包括尺寸标注和技术要求",
            "priority": "high",
            "status": "pending",
            "product_update_status": "pending",
            "drawing_upload_status": "pending",
        },
        "is_system": True,
    },
    {
        "name": "BOM表",
        "description": "制作物料清单",
        "category": TemplateCategory.MOLD_DESIGN,
        "module_type": ModuleType.JOB_TASK,
        "template_data": {
            "title": "BOM表制作",
            "task_content": "根据设计要求制作详细的物料清单（BOM），包括材料规格和数量",
            "priority": "medium",
            "status": "pending",
            "product_update_status": "pending",
            "drawing_upload_status": "pending",
        },
        "is_system": True,
    },
    {
        "name": "热流道设计",
        "description": "热流道系统设计",
        "category": TemplateCategory.MOLD_DESIGN,
        "module_type": ModuleType.JOB_TASK,
        "template_data": {
            "title": "热流道设计",
            "task_content": "设计热流道系统，包括加热元件布局和温度控制方案",
            "priority": "high",
            "status": "pending",
            "product_update_status": "pending",
            "drawing_upload_status": "pending",
        },
        "is_system": True,
    },
    {
        "name": "热流道订购",
        "description": "热流道零件采购",
        "category": TemplateCategory.MOLD_DESIGN,
        "module_type": ModuleType.JOB_TASK,
        "template_data": {
            "title": "热流道订购",
            "task_content": "根据设计要求采购热流道相关零件和配件",
            "priority": "medium",
            "status": "pending",
            "product_update_status": "not_required",
            "drawing_upload_status": "pending",
        },
        "is_system": True,
    },
    {
        "name": "模胚订购",
        "description": "模具胚料采购",
        "category": TemplateCategory.MOLD_DESIGN,
        "module_type": ModuleType.JOB_TASK,
        "template_data": {
            "title": "模胚订购",
            "task_content": "根据模具设计要求采购合适的模胚",
            "priority": "medium",
            "status": "pending",
            "product_update_status": "not_required",
            "drawing_upload_status": "pending",
        },
        "is_system": True,
    },
    {
        "name": "配件订购",
        "description": "模具配件采购",
        "category": TemplateCategory.MOLD_DESIGN,
        "module_type": ModuleType.JOB_TASK,
        "template_data": {
            "title": "配件订购",
            "task_content": "采购模具所需的标准件和定制配件",
            "priority": "medium",
            "status": "pending",
            "product_update_status": "not_required",
            "drawing_upload_status": "pending",
        },
        "is_system": True,
    },
    {
        "name": "油缸订购",
        "description": "油缸采购",
        "category": TemplateCategory.MOLD_DESIGN,
        "module_type": ModuleType.JOB_TASK,
        "template_data": {
            "title": "油缸订购",
            "task_content": "根据设计要求采购油缸相关零件和配件",
            "priority": "low",
            "status": "pending",
            "product_update_status": "not_required",
            "drawing_upload_status": "pending",
        },
        "is_system": True,
    },
    {
        "name": "改模",
        "description": "模具修改模任务",
        "category": TemplateCategory.MOLD_DESIGN,
        "module_type": ModuleType.JOB_TASK,
        "template_data": {
            "title": "改模",
            "task_content": "根据设计要求改模，包括改模原因、改模内容、改模时间等",
            "priority": "medium",
            "status": "pending",
            "product_update_status": "pending",
            "drawing_upload_status": "pending",
        },
        "is_system": True,
    },
    # 产品设计类模板
    {
        "name": "外观定义",
        "description": "产品外观设计定义",
        "category": TemplateCategory.PRODUCT_DESIGN,
        "module_type": ModuleType.JOB_TASK,
        "template_data": {
            "title": "外观定义",
            "task_content": "定义产品的外观设计方案，包括造型、色彩和材质",
            "priority": "high",
            "status": "pending",
            "product_update_status": "pending",
            "drawing_upload_status": "pending",
        },
        "is_system": True,
    },
    {
        "name": "浇口定义",
        "description": "浇口方案定义",
        "category": TemplateCategory.PRODUCT_DESIGN,
        "module_type": ModuleType.JOB_TASK,
        "template_data": {
            "title": "浇口定义",
            "task_content": "定义产品的浇口方案，包括浇口位置和数量",
            "priority": "high",
            "status": "pending",
            "product_update_status": "pending",
            "drawing_upload_status": "pending",
        },
        "is_system": True,
    },
    {
        "name": "拔模处理",
        "description": "拔模处理",
        "category": TemplateCategory.PRODUCT_DESIGN,
        "module_type": ModuleType.JOB_TASK,
        "template_data": {
            "title": "拔模处理",
            "task_content": "对模具进行拔模处理，确保产品脱模顺畅",
            "priority": "medium",
            "status": "pending",
            "product_update_status": "pending",
            "drawing_upload_status": "pending",
        },
        "is_system": True,
    },
    {
        "name": "装配处理",
        "description": "产品装配工艺处理",
        "category": TemplateCategory.PRODUCT_DESIGN,
        "module_type": ModuleType.JOB_TASK,
        "template_data": {
            "title": "装配处理",
            "task_content": "设计产品装配工艺和流程，确保装配效率和质量",
            "priority": "medium",
            "status": "pending",
            "product_update_status": "pending",
            "drawing_upload_status": "pending",
        },
        "is_system": True,
    },
    {
        "name": "胶厚处理",
        "description": "产品胶厚优化处理",
        "category": TemplateCategory.PRODUCT_DESIGN,
        "module_type": ModuleType.JOB_TASK,
        "template_data": {
            "title": "胶厚处理",
            "task_content": "优化产品胶厚分布，确保结构强度和材料使用效率，减少缩水银、厚薄印等现象",
            "priority": "medium",
            "status": "pending",
            "product_update_status": "pending",
            "drawing_upload_status": "pending",
        },
        "is_system": True,
    },
]
