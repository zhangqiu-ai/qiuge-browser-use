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
