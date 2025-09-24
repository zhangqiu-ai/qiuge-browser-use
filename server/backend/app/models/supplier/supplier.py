import uuid
from sqlmodel import Field, SQLModel, Relationship
from typing import Optional, List, Dict, Any
from pydantic import EmailStr
from sqlalchemy import JSON
from typing import TYPE_CHECKING
from datetime import datetime

from ..common import FieldTemplate, FieldTemplatesPublic
from app.utils.utils import cn_now

if TYPE_CHECKING:
    from ..steel.steel import Steel
    from ..plastic.plastic import Plastic


# Shared properties
class SupplierBase(SQLModel):
    name: str = Field(index=True, max_length=255)  # 供应商名称
    contact_name: Optional[str] | None = Field(default=None, max_length=255)  # 联系人
    email: Optional[EmailStr] | None = Field(default=None, max_length=255)  # 邮箱
    phone: Optional[str] | None = Field(default=None, max_length=50)  # 电话
    address: Optional[str] | None = Field(default=None, max_length=512)  # 地址
    tax_id: Optional[str] | None = Field(
        default=None, index=True, max_length=100
    )  # 税号
    bank_name: Optional[str] | None = Field(default=None, max_length=255)  # 银行名称
    bank_account: Optional[str] | None = Field(default=None, max_length=50)  # 银行账号
    payment_terms: Optional[str] | None = Field(
        default=None, max_length=255
    )  # 付款条件
    is_active: bool = Field(default=True)  # 是否激活
    notes: Optional[str] | None = Field(default=None)  # 备注
    # 添加动态属性字段，用于存储自定义字段
    attributes: Dict[str, Any] = Field(
        default={}, sa_type=JSON, description="存储动态添加的自定义字段"
    )

    created_at: datetime = Field(default_factory=cn_now)  # 创建时间
    updated_at: datetime = Field(default_factory=cn_now)  # 更新时间


# Properties to receive via API on creation
class SupplierCreate(SQLModel):
    name: str = Field(max_length=255)  # 供应商名称
    contact_name: Optional[str] = Field(default=None, max_length=255)  # 联系人
    email: Optional[EmailStr] = Field(default=None, max_length=255)  # 邮箱
    phone: Optional[str] = Field(default=None, max_length=50)  # 电话
    address: Optional[str] = Field(default=None, max_length=512)  # 地址
    tax_id: Optional[str] = Field(default=None, max_length=100)  # 税号
    bank_name: Optional[str] = Field(default=None, max_length=255)  # 银行名称
    bank_account: Optional[str] = Field(default=None, max_length=50)  # 银行账号
    payment_terms: Optional[str] = Field(default=None, max_length=255)  # 付款条件
    is_active: Optional[bool] = Field(default=True)  # 是否激活
    notes: Optional[str] = Field(default=None)  # 备注
    attributes: Optional[Dict[str, Any]] = Field(default_factory=dict)  # 动态属性字段


# Properties to receive via API on update, all are optional
class SupplierUpdate(SupplierBase):
    name: Optional[str] | None = Field(default=None, max_length=255)
    attributes: Optional[Dict[str, Any]] | None = Field(default=None)


# Database model
class Supplier(SupplierBase, table=True):
    __tablename__ = "supplier"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    steels: List["Steel"] = Relationship(back_populates="supplier")
    plastics: List["Plastic"] = Relationship(back_populates="supplier")


# Properties to return via API, hiding sensitive data
class SupplierPublic(SupplierBase):
    id: uuid.UUID


class SuppliersPublic(SQLModel):
    data: List[SupplierPublic]
    count: int


# 用于定义字段模板的模型
class SupplierFieldTemplate(FieldTemplate):
    pass


# 用于管理字段模板的响应模型
class SupplierFieldTemplatesPublic(FieldTemplatesPublic):
    pass
