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
    # 设计类
    {
        "code": "mold_designer",
        "name": "模具设计师",
        "category": "technical",
        "description": "负责模具结构设计、产品分析、模流分析等工作",
        "is_system": True,
        "sort_order": 10,
    },
    {
        "code": "product_designer",
        "name": "产品设计师",
        "category": "technical",
        "description": "负责产品外观设计、结构设计等工作",
        "is_system": True,
        "sort_order": 15,
    },
    {
        "code": "2d_drafter",
        "name": "2D制图师",
        "category": "technical",
        "description": "负责2D工程图绘制、技术图纸制作等工作",
        "is_system": True,
        "sort_order": 20,
    },
    {
        "code": "3d_modeler",
        "name": "3D建模师",
        "category": "technical",
        "description": "负责3D产品建模、模具建模等工作",
        "is_system": True,
        "sort_order": 25,
    },
    {
        "code": "process_engineer",
        "name": "工艺工程师",
        "category": "technical",
        "description": "负责生产工艺设计、优化和改进",
        "is_system": True,
        "sort_order": 30,
    },
    
    # 编程类
    {
        "code": "cnc_programmer",
        "name": "CNC编程员",
        "category": "technical",
        "description": "负责CNC加工程序编制和优化",
        "is_system": True,
        "sort_order": 35,
    },
    {
        "code": "cam_programmer",
        "name": "CAM编程员",
        "category": "technical",
        "description": "负责CAM编程和加工路径优化",
        "is_system": True,
        "sort_order": 40,
    },
    
    # 操作类
    {
        "code": "cnc_operator",
        "name": "CNC操作员",
        "category": "technical",
        "description": "负责CNC机床操作和日常维护",
        "is_system": True,
        "sort_order": 45,
    },
    {
        "code": "edm_operator",
        "name": "EDM操作员",
        "category": "technical",
        "description": "负责电火花机床操作和维护",
        "is_system": True,
        "sort_order": 50,
    },
    {
        "code": "wire_cut_operator",
        "name": "线切割操作员",
        "category": "technical",
        "description": "负责线切割设备操作和维护",
        "is_system": True,
        "sort_order": 55,
    },
    {
        "code": "injection_operator",
        "name": "注塑机操作员",
        "category": "technical",
        "description": "负责注塑机操作、调机和生产",
        "is_system": True,
        "sort_order": 60,
    },
    {
        "code": "grinding_operator",
        "name": "磨床操作员",
        "category": "technical",
        "description": "负责磨床操作和精密加工",
        "is_system": True,
        "sort_order": 65,
    },
    
    # 装配维修类
    {
        "code": "toolmaker",
        "name": "钳工",
        "category": "technical",
        "description": "负责模具装配、调试和维修",
        "is_system": True,
        "sort_order": 70,
    },
    {
        "code": "mold_fitter",
        "name": "模具装配工",
        "category": "technical",
        "description": "负责模具组装和精度调整",
        "is_system": True,
        "sort_order": 75,
    },
    {
        "code": "maintenance_tech",
        "name": "维修工",
        "category": "technical",
        "description": "负责设备维修和保养",
        "is_system": True,
        "sort_order": 80,
    },
    {
        "code": "mold_maintenance",
        "name": "模具保养员",
        "category": "technical",
        "description": "负责模具日常保养和维护",
        "is_system": True,
        "sort_order": 85,
    },
    
    # 试模调试类
    {
        "code": "trial_operator",
        "name": "试模员",
        "category": "technical",
        "description": "负责新模具试模和参数调试",
        "is_system": True,
        "sort_order": 90,
    },
    {
        "code": "debug_engineer",
        "name": "调试工程师",
        "category": "technical",
        "description": "负责模具调试和问题解决",
        "is_system": True,
        "sort_order": 95,
    },
    {
        "code": "injection_tech",
        "name": "注塑技术员",
        "category": "technical",
        "description": "负责注塑工艺调试和优化",
        "is_system": True,
        "sort_order": 100,
    },
    
    # 质量检验类
    {
        "code": "qc_inspector",
        "name": "质检员",
        "category": "technical",
        "description": "负责产品质量检验和记录",
        "is_system": True,
        "sort_order": 105,
    },
    {
        "code": "incoming_inspector",
        "name": "来料检验员",
        "category": "technical",
        "description": "负责原材料和零件进货检验",
        "is_system": True,
        "sort_order": 110,
    },
    {
        "code": "final_inspector",
        "name": "终检员",
        "category": "technical",
        "description": "负责成品最终检验和包装检查",
        "is_system": True,
        "sort_order": 115,
    },
    {
        "code": "qa_engineer",
        "name": "质量工程师",
        "category": "technical",
        "description": "负责质量体系管理和持续改进",
        "is_system": True,
        "sort_order": 120,
    },
    
    # 管理类
    {
        "code": "workshop_supervisor",
        "name": "车间主管",
        "category": "management",
        "description": "负责车间日常管理和生产协调",
        "is_system": True,
        "sort_order": 125,
    },
    {
        "code": "workshop_director",
        "name": "车间主任",
        "category": "management",
        "description": "负责车间整体运营和人员管理",
        "is_system": True,
        "sort_order": 130,
    },
    {
        "code": "production_manager",
        "name": "生产经理",
        "category": "management",
        "description": "负责生产计划制定和执行管理",
        "is_system": True,
        "sort_order": 135,
    },
    {
        "code": "technical_manager",
        "name": "技术经理",
        "category": "management",
        "description": "负责技术团队管理和技术决策",
        "is_system": True,
        "sort_order": 140,
    },
    {
        "code": "project_manager",
        "name": "项目经理",
        "category": "management",
        "description": "负责项目整体管理和进度控制",
        "is_system": True,
        "sort_order": 145,
    },
    {
        "code": "factory_manager",
        "name": "厂长",
        "category": "management",
        "description": "负责工厂整体运营和战略管理",
        "is_system": True,
        "sort_order": 150,
    },
    
    # 计划物流类
    {
        "code": "production_planner",
        "name": "生产计划员",
        "category": "logistics",
        "description": "负责生产计划制定和物料需求计划",
        "is_system": True,
        "sort_order": 155,
    },
    {
        "code": "material_controller",
        "name": "物料控制员",
        "category": "logistics",
        "description": "负责物料控制和库存管理",
        "is_system": True,
        "sort_order": 160,
    },
    {
        "code": "warehouse_keeper",
        "name": "仓管员",
        "category": "logistics",
        "description": "负责仓库管理和物料收发",
        "is_system": True,
        "sort_order": 165,
    },
    {
        "code": "shipping_clerk",
        "name": "发货员",
        "category": "logistics",
        "description": "负责产品包装和发货管理",
        "is_system": True,
        "sort_order": 170,
    },
    
    # 采购销售类
    {
        "code": "purchaser",
        "name": "采购员",
        "category": "sales",
        "description": "负责原材料和设备采购",
        "is_system": True,
        "sort_order": 175,
    },
    {
        "code": "sales_engineer",
        "name": "销售工程师",
        "category": "sales",
        "description": "负责技术销售和客户技术支持",
        "is_system": True,
        "sort_order": 180,
    },
    {
        "code": "sales_rep",
        "name": "销售代表",
        "category": "sales",
        "description": "负责客户开发和订单跟进",
        "is_system": True,
        "sort_order": 185,
    },
    {
        "code": "business_manager",
        "name": "业务经理",
        "category": "sales",
        "description": "负责业务团队管理和客户关系维护",
        "is_system": True,
        "sort_order": 190,
    },
    
    # 支持类
    {
        "code": "safety_officer",
        "name": "安全员",
        "category": "other",
        "description": "负责生产安全管理和安全培训",
        "is_system": True,
        "sort_order": 195,
    },
    {
        "code": "trainer",
        "name": "培训师",
        "category": "other",
        "description": "负责员工技能培训和知识传授",
        "is_system": True,
        "sort_order": 200,
    },
    {
        "code": "document_controller",
        "name": "文档管理员",
        "category": "other",
        "description": "负责技术文档和图纸管理",
        "is_system": True,
        "sort_order": 205,
    },
    {
        "code": "it_support",
        "name": "IT支持",
        "category": "other",
        "description": "负责信息系统维护和技术支持",
        "is_system": True,
        "sort_order": 210,
    },
    
    # 财务行政类
    {
        "code": "accountant",
        "name": "会计",
        "category": "finance",
        "description": "负责财务核算和报表编制",
        "is_system": True,
        "sort_order": 215,
    },
    {
        "code": "cost_analyst",
        "name": "成本分析员",
        "category": "finance",
        "description": "负责生产成本分析和控制",
        "is_system": True,
        "sort_order": 220,
    },
    {
        "code": "hr_specialist",
        "name": "人事专员",
        "category": "other",
        "description": "负责人力资源管理和员工服务",
        "is_system": True,
        "sort_order": 225,
    },
    {
        "code": "admin_clerk",
        "name": "行政文员",
        "category": "other",
        "description": "负责行政事务处理和文件管理",
        "is_system": True,
        "sort_order": 230,
    },
    
    # 临时工类
    {
        "code": "temp_worker",
        "name": "临时工",
        "category": "other",
        "description": "负责临时性工作和辅助生产任务",
        "is_system": True,
        "sort_order": 235,
    },
]
