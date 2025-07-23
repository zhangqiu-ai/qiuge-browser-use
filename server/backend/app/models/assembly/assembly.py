import uuid
from sqlmodel import Field, SQLModel, Relationship
from typing import Optional, Dict, Any, List, TYPE_CHECKING
from datetime import datetime
from sqlalchemy import JSON
from app.utils.utils import cn_now

if TYPE_CHECKING:
    from ..product.product import Product


# 组装关系基类
class ProductAssemblyBase(SQLModel):
    assembly_name: Optional[str] = Field(
        default=None, max_length=100, description="组装名称"
    )
    parent_product_id: Optional[uuid.UUID] = Field(
        foreign_key="product.id", description="父产品ID"
    )
    child_product_id: Optional[uuid.UUID] = Field(
        foreign_key="product.id", description="子产品ID"
    )
    quantity: int = Field(default=1, description="组装数量")
    position: Optional[str] = Field(
        default=None, max_length=100, description="装配位置/序号"
    )
    notes: Optional[str] = Field(default=None, description="备注")
    is_active: bool = Field(default=True, description="是否激活")
    is_deleted: bool = Field(default=False, description="是否软删除")
    attributes: Dict[str, Any] = Field(
        default={}, sa_type=JSON, description="自定义扩展字段"
    )


# 创建用
class ProductAssemblyCreate(ProductAssemblyBase):
    pass


# 更新用
class ProductAssemblyUpdate(SQLModel):
    assembly_name: Optional[str] = None
    quantity: Optional[int] = None
    position: Optional[str] = None
    notes: Optional[str] = None
    is_active: Optional[bool] = None
    is_deleted: Optional[bool] = None
    attributes: Optional[Dict[str, Any]] = None


# 数据库模型
class ProductAssembly(ProductAssemblyBase, table=True):
    __tablename__ = "product_assembly"
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    parent_product: "Product" = Relationship(
        sa_relationship_kwargs={"foreign_keys": "[ProductAssembly.parent_product_id]"},
        back_populates="child_assemblies",
    )
    child_product: "Product" = Relationship(
        sa_relationship_kwargs={"foreign_keys": "[ProductAssembly.child_product_id]"},
        back_populates="parent_assemblies",
    )
    created_at: datetime = Field(default_factory=cn_now)
    updated_at: datetime = Field(default_factory=cn_now)


# API返回用
class ProductAssemblyPublic(ProductAssemblyBase):
    id: uuid.UUID
    created_at: datetime
    updated_at: datetime


class ProductAssembliesPublic(SQLModel):
    data: List[ProductAssemblyPublic]
    count: int
