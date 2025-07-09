import uuid
from sqlmodel import Field, SQLModel
from typing import Optional, List, Dict, Any
from pydantic import EmailStr
from sqlalchemy import JSON


# Shared properties
class CustomerBase(SQLModel):
    name: str = Field(index=True, max_length=255)
    contact_name: Optional[str] | None = Field(default=None, max_length=255)
    email: Optional[EmailStr] | None = Field(default=None, max_length=255)
    phone: Optional[str] | None = Field(default=None, max_length=50)
    address: Optional[str] | None = Field(default=None, max_length=512)
    tax_id: Optional[str] | None = Field(default=None, index=True, max_length=100)
    is_active: bool = Field(default=True)
    notes: Optional[str] | None = Field(default=None)
    # 添加动态属性字段，用于存储自定义字段
    attributes: Dict[str, Any] = Field(
        default={},
        sa_type=JSON,
        description="存储动态添加的自定义字段"
    )


# Properties to receive via API on creation
class CustomerCreate(CustomerBase):
    pass


# Properties to receive via API on update, all are optional
class CustomerUpdate(CustomerBase):
    name: Optional[str] | None = Field(default=None, max_length=255)
    attributes: Optional[Dict[str, Any]] | None = Field(default=None)


# Database model
class Customer(CustomerBase, table=True):
    __tablename__ = "customer"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)


# Properties to return via API, hiding sensitive data
class CustomerPublic(CustomerBase):
    id: uuid.UUID


class CustomersPublic(SQLModel):
    data: List[CustomerPublic]
    count: int


# 用于定义字段模板的模型
class CustomerFieldTemplate(SQLModel):
    field_key: str = Field(..., description="字段键名")
    field_type: str = Field(..., description="字段类型 (text, number, date, select 等)")
    field_label: str = Field(..., description="字段显示名称")
    required: bool = Field(default=False, description="是否必填")
    options: Optional[List[Dict[str, str]]] = Field(
        default=None,
        description="选项列表，用于select类型字段"
    )
    default_value: Optional[Any] = Field(default=None, description="默认值")
    validation_rules: Optional[Dict[str, Any]] = Field(
        default=None,
        description="验证规则"
    )


# 用于管理字段模板的响应模型
class CustomerFieldTemplatesPublic(SQLModel):
    data: List[CustomerFieldTemplate]
    count: int
