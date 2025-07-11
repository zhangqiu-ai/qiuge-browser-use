from sqlmodel import SQLModel, Field
from typing import Optional, List, Dict, Any


class FieldTemplate(SQLModel):
    field_key: str = Field(..., description="字段键名")
    field_type: str = Field(..., description="字段类型 (text, number, date, select 等)")
    field_label: str = Field(..., description="字段显示名称")
    required: bool = Field(default=False, description="是否必填")
    options: Optional[List[Dict[str, str]]] = Field(
        default=None, description="选项列表，用于select类型字段"
    )
    default_value: Optional[Any] = Field(default=None, description="默认值")
    validation_rules: Optional[Dict[str, Any]] = Field(
        default=None, description="验证规则"
    )
    unit: Optional[str] = Field(default=None, description="单位")
    category: Optional[str] = Field(
        default=None, description="字段分类(mechanical, chemical, physical等)"
    )


class FieldTemplatesPublic(SQLModel):
    data: List[FieldTemplate]
    count: int


class Message(SQLModel):
    message: str


# 模具类型
class MoldType:
    PLASTIC = "plastic"  # 塑胶模具
    METAL = "metal"  # 五金模具
    SILICONE = "silicone"  # 硅胶模具
    RUBBER = "rubber"  # 橡胶模具
    OTHER = "other"  # 其他类型


# 模具要求等级
class MoldRequirementLevel:
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"


# 流道类型
class RunnerType:
    COLD_RUNNER = "cold_runner"  # 冷流道
    HOT_RUNNER = "hot_runner"  # 热流道


# 浇口类型
class GateType:
    SPRUE_GATE = "sprue_gate"  # 大水口
    PIN_POINT_GATE = "pin_point_gate"  # 点浇口
    SUBMARINE_GATE = "submarine_gate"  # 潜水口
    EDGE_GATE = "edge_gate"  # 边浇口
    FAN_GATE = "fan_gate"  # 扇形浇口
    OTHER = "other"  # 其他类型


# 热流道类型
class HotRunnerType:
    VALVE = "valve"  # 针阀式
    SEQUENCE = "sequence"  # 顺序阀
    PIN_POINT = "pin_point"  # 针点式
    OPEN = "open"  # 开放式
    OTHER = "other"  # 其他类型


# 模具技术要求基类
class MoldTechnicalRequirementBase(SQLModel):
    mold_type: str | None = Field(
        default=None, max_length=20, description="模具类型"
    )  # 模具类型
    requirement_level: str | None = Field(
        default=None, max_length=20, description="模具要求等级"
    )
    mold_life_shots: int | None = Field(
        default=None, description="模具设计寿命（模次）"
    )
    runner_type: str | None = Field(
        default=None,
        max_length=50,
        description="流道类型 (e.g., cold_runner, hot_runner)",
    )
    gate_type: str | None = Field(
        default=None,
        max_length=50,
        description="浇口类型 (e.g., sprue_gate, pin_point_gate)",
    )
    gate_count: int | None = Field(default=None, description="进胶点数量")
    hot_runner_type: str | None = Field(
        default=None, max_length=50, description="热流道类型 (e.g., valve, open)"
    )
