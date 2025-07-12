import uuid
from sqlmodel import Field, SQLModel, Relationship
from typing import Optional, List, Dict, Any, TYPE_CHECKING
from pydantic import EmailStr
from sqlalchemy import JSON
from datetime import datetime

if TYPE_CHECKING:
    from ..mold.mold import Mold
    from ..quotation.quotation import Quotation
    from ..product.product import Product
    from ..project.project import Project

from app.utils.utils import cn_now
from ..common import FieldTemplate, FieldTemplatesPublic


# Shared properties
class CustomerBase(SQLModel):
    name: str = Field(index=True, max_length=255)  # 客户名称
    contact_name: Optional[str] | None = Field(default=None, max_length=255)  # 联系人
    email: Optional[EmailStr] | None = Field(default=None, max_length=255)  # 邮箱
    phone: Optional[str] | None = Field(default=None, max_length=50)  # 电话
    address: Optional[str] | None = Field(default=None, max_length=512)  # 地址
    tax_id: Optional[str] | None = Field(
        default=None, index=True, max_length=100
    )  # 税号
    is_active: bool = Field(default=True)  # 是否激活
    notes: Optional[str] | None = Field(default=None)  # 备注
    # 添加动态属性字段，用于存储自定义字段
    attributes: Dict[str, Any] = Field(
        default={}, sa_type=JSON, description="存储动态添加的自定义字段"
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
    molds: List["Mold"] = Relationship(back_populates="customer")  # 客户的模具列表
    quotations: List["Quotation"] = Relationship(back_populates="customer")  # 客户的报价单列表
    products: List["Product"] = Relationship(back_populates="customer")  # 客户的产品列表
    projects: List["Project"] = Relationship(back_populates="customer")  # 客户的项目列表

    created_at: datetime = Field(default_factory=cn_now)  # 创建时间
    updated_at: datetime = Field(default_factory=cn_now)  # 更新时间


# Properties to return via API, hiding sensitive data
class CustomerPublic(CustomerBase):
    id: uuid.UUID


class CustomersPublic(SQLModel):
    data: List[CustomerPublic]
    count: int


# 用于定义字段模板的模型
class CustomerFieldTemplate(FieldTemplate):
    pass


# 用于管理字段模板的响应模型
class CustomerFieldTemplatesPublic(FieldTemplatesPublic):
    pass
