# 导入 SQLAlchemy 模型
from .user import (
    User,
    UserBase,
    UserCreate,
    UserRegister,
    UserUpdate,
    UserUpdateMe,
    UserPublic,
    UsersPublic,
    UpdatePassword,
)
from .item import (
    Item,
    ItemBase,
    ItemCreate,
    ItemUpdate,
    ItemPublic,
    ItemsPublic,
)
from .auth import Token, TokenPayload, NewPassword
from .common import Message
from .common import FieldTemplate, FieldTemplatesPublic

from .cron_task import (
    CronTask,
    CronTaskBase,
    CronTaskPublic,
    CronTasksPublic,
)

from .customer.customer import (
    Customer,
    CustomerCreate,
    CustomerUpdate,
    CustomerPublic,
    CustomersPublic,
)

from .supplier.supplier import (
    Supplier,
    SupplierCreate,
    SupplierUpdate,
    SupplierPublic,
    SuppliersPublic,
    SupplierFieldTemplate,
    SupplierFieldTemplatesPublic,
)

from .steel.steel import (
    Steel,
    SteelCreate,
    SteelUpdate,
    SteelPublic,
    SteelsPublic,
)

from .plastic.plastic import (
    Plastic,
    PlasticCreate,
    PlasticUpdate,
    PlasticPublic,
    PlasticsPublic,
)

from .role.role import (
    Role,
    RoleBase,
    RoleCreate,
    RoleUpdate,
    RoleRead,
)

# 导入 SQLAlchemy 的 Base 或 SQLModel
from sqlalchemy.ext.declarative import declarative_base

# 定义 Base 或 SQLModel

Base = declarative_base()

# 导出 SQLAlchemy 元数据
__all__ = [
    # User models
    "User",
    "UserBase",
    "UserCreate",
    "UserRegister",
    "UserUpdate",
    "UserUpdateMe",
    "UserPublic",
    "UsersPublic",
    "UpdatePassword",
    # Item models
    "Item",
    "ItemBase",
    "ItemCreate",
    "ItemUpdate",
    "ItemPublic",
    "ItemsPublic",
    # Auth models
    "Token",
    "TokenPayload",
    "NewPassword",
    # Common models
    "Message",
    "FieldTemplate",
    "FieldTemplatesPublic",
    # CronTask models
    "CronTask",
    "CronTaskBase",
    "CronTaskPublic",
    "CronTasksPublic",
    # Customer models
    "Customer",
    "CustomerCreate",
    "CustomerUpdate",
    "CustomerPublic",
    "CustomersPublic",
    # Supplier models
    "Supplier",
    "SupplierCreate",
    "SupplierUpdate",
    "SupplierPublic",
    "SuppliersPublic",
    "SupplierFieldTemplate",
    "SupplierFieldTemplatesPublic",
    # Steel models
    "Steel",
    "SteelCreate",
    "SteelUpdate",
    "SteelPublic",
    "SteelsPublic",
    # Plastic models
    "Plastic",
    "PlasticCreate",
    "PlasticUpdate",
    "PlasticPublic",
    "PlasticsPublic",
    # Base model
    "Base",
    # Role models
    "Role",
    "RoleBase",
    "RoleCreate",
    "RoleUpdate",
    "RoleRead",
]
