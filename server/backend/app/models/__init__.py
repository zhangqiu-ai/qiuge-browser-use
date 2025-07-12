# 导入 SQLAlchemy 模型
from .auth import Token, TokenPayload, NewPassword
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

from .trial_molding.trial_molding import (
    TrialMolding,
    TrialMoldingCreate,
    TrialMoldingUpdate,
    TrialMoldingPublic,
    TrialMoldingsPublic,
    TrialMoldingFieldTemplate,
    TrialMoldingFieldTemplatesPublic,
)

from .role.role import (
    Role,
    RoleBase,
    RoleCreate,
    RoleUpdate,
    RoleRead,
)

from .quotation.quotation import (
    Quotation,
    QuotationBase,
    QuotationCreate,
    QuotationUpdate,
    QuotationPublic,
    QuotationsPublic,
    QuotationStatus,
    QuotationFieldTemplate,
    QuotationFieldTemplatesPublic,
)

from .mold.mold import (
    Mold,
    MoldBase,
    MoldCreate,
    MoldUpdate,
    MoldPublic,
    MoldsPublic,
    MoldStatus,
    MoldFieldTemplate,
    MoldFieldTemplatesPublic,
)

from .mold_development.mold_development import (
    MoldDevelopment,
    MoldDevelopmentBase,
    MoldDevelopmentCreate,
    MoldDevelopmentUpdate,
    MoldDevelopmentPublic,
    MoldDevelopmentsPublic,
    DevelopmentStage,
    DevelopmentStatus,
    MoldDevelopmentFieldTemplate,
    MoldDevelopmentFieldTemplatesPublic,
)

from .product.product import (
    Product,
    ProductBase,
    ProductCreate,
    ProductUpdate,
    ProductPublic,
    ProductsPublic,
    ProductStatus,
    ProductFieldTemplate,
    ProductFieldTemplatesPublic,
)

from .mold_modification.mold_modification import (
    MoldModification,
    MoldModificationBase,
    MoldModificationCreate,
    MoldModificationUpdate,
    MoldModificationPublic,
    MoldModificationsPublic,
    ModificationReasonType,
    ModificationStatus,
    MoldModificationFieldTemplate,
    MoldModificationFieldTemplatesPublic,
)

from .project.project import (
    Project,
    ProjectBase,
    ProjectCreate,
    ProjectUpdate,
    ProjectPublic,
    ProjectsPublic,
    ProjectStatus,
    ProjectType,
)

from .position.position import (
    Position,
    PositionBase,
    PositionCreate,
    PositionUpdate,
    PositionPublic,
    PositionsPublic,
    PositionType,
)

from .position.position_type import (
    PositionType,
    PositionTypeBase,
    PositionTypeCreate,
    PositionTypeUpdate,
    PositionTypePublic,
    PositionTypesPublic,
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
    # Trial Molding models
    "TrialMolding",
    "TrialMoldingCreate",
    "TrialMoldingUpdate",
    "TrialMoldingPublic",
    "TrialMoldingsPublic",
    "TrialMoldingFieldTemplate",
    "TrialMoldingFieldTemplatesPublic",
    # Base model
    "Base",
    # Role models
    "Role",
    "RoleBase",
    "RoleCreate",
    "RoleUpdate",
    "RoleRead",
    # Quotation models
    "Quotation",
    "QuotationBase",
    "QuotationCreate",
    "QuotationUpdate",
    "QuotationPublic",
    "QuotationsPublic",
    "QuotationStatus",
    "QuotationFieldTemplate",
    "QuotationFieldTemplatesPublic",
    # Mold models
    "Mold",
    "MoldBase",
    "MoldCreate",
    "MoldUpdate",
    "MoldPublic",
    "MoldsPublic",
    "MoldStatus",
    "MoldFieldTemplate",
    "MoldFieldTemplatesPublic",
    # Mold Development models
    "MoldDevelopment",
    "MoldDevelopmentBase",
    "MoldDevelopmentCreate",
    "MoldDevelopmentUpdate",
    "MoldDevelopmentPublic",
    "MoldDevelopmentsPublic",
    "DevelopmentStage",
    "DevelopmentStatus",
    "MoldDevelopmentFieldTemplate",
    "MoldDevelopmentFieldTemplatesPublic",
    # Product models
    "Product",
    "ProductBase",
    "ProductCreate",
    "ProductUpdate",
    "ProductPublic",
    "ProductsPublic",
    "ProductStatus",
    "ProductFieldTemplate",
    "ProductFieldTemplatesPublic",
    # Mold Modification models
    "MoldModification",
    "MoldModificationBase",
    "MoldModificationCreate",
    "MoldModificationUpdate",
    "MoldModificationPublic",
    "MoldModificationsPublic",
    "ModificationReasonType",
    "ModificationStatus",
    "MoldModificationFieldTemplate",
    "MoldModificationFieldTemplatesPublic",
    # Project models
    "Project",
    "ProjectBase",
    "ProjectCreate",
    "ProjectUpdate",
    "ProjectPublic",
    "ProjectsPublic",
    "ProjectStatus",
    "ProjectType",
    # Position models
    "Position",
    "PositionBase",
    "PositionCreate",
    "PositionUpdate",
    "PositionPublic",
    "PositionsPublic",
    "PositionType",
    # Position Type models
    "PositionType",
    "PositionTypeBase",
    "PositionTypeCreate",
    "PositionTypeUpdate",
    "PositionTypePublic",
    "PositionTypesPublic",
]
