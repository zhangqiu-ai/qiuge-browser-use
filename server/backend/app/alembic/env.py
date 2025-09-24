import os
from logging.config import fileConfig

from alembic import context
from sqlalchemy import engine_from_config, pool
from sqlmodel import SQLModel

# this is the Alembic Config object, which provides
# access to the values within the .ini file in use.
config = context.config

# Interpret the config file for Python logging.
# This line sets up loggers basically.
fileConfig(config.config_file_name)

# add your model's MetaData object here
# for 'autogenerate' support
# from myapp import mymodel
# target_metadata = mymodel.Base.metadata
# target_metadata = None

from app.core.config import settings # noqa
from app.models.auth import *
from app.models.common import *
from app.models.cron_task import *
from app.models.customer.customer import *
from app.models.item import *
from app.models.mold.mold import *
from app.models.mold_development.mold_development import *
from app.models.mold_modification.mold_modification import *
from app.models.plastic.plastic import *
from app.models.position.position import *
from app.models.position.position_type import *
from app.models.product.product import *
from app.models.project.project import *
from app.models.quotation.quotation import *
from app.models.role.role import *
from app.models.steel.steel import *
from app.models.supplier.supplier import *
from app.models.trial_molding.trial_molding import *
from app.models.user import *

target_metadata = SQLModel.metadata

# other values from the config, defined by the needs of env.py,
# can be acquired:
# my_important_option = config.get_main_option("my_important_option")
# ... etc.


def get_url():
    url = str(settings.SQLALCHEMY_DATABASE_URI)
    # Convert async URL to sync URL for Alembic
    return url.replace("postgresql+asyncpg://", "postgresql://")


def run_migrations_offline():
    """Run migrations in 'offline' mode.

    This configures the context with just a URL
    and not an Engine, though an Engine is acceptable
    here as well.  By skipping the Engine creation
    we don't even need a DBAPI to be available.

    Calls to context.execute() here emit the given string to the
    script output.

    """
    url = get_url()
    context.configure(
        url=url, target_metadata=target_metadata, literal_binds=True, compare_type=True
    )

    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online():
    """Run migrations in 'online' mode.

    In this scenario we need to create an Engine
    and associate a connection with the context.

    """
    configuration = config.get_section(config.config_ini_section)
    configuration["sqlalchemy.url"] = get_url()
    connectable = engine_from_config(
        configuration,
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )

    with connectable.connect() as connection:
        context.configure(
            connection=connection, target_metadata=target_metadata, compare_type=True
        )

        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
