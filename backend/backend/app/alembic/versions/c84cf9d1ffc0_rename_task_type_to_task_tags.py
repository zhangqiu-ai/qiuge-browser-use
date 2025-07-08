"""rename_task_type_to_task_tags

Revision ID: c84cf9d1ffc0
Revises: 6e2c8ee764cc
Create Date: 2025-03-23 16:03:35.064127

"""
from alembic import op
import sqlalchemy as sa
import sqlmodel.sql.sqltypes


# revision identifiers, used by Alembic.
revision = 'c84cf9d1ffc0'
down_revision = '6e2c8ee764cc'
branch_labels = None
depends_on = None


def upgrade():
    # Rename column from task_type to task_tags
    op.alter_column('cron_task', 'task_type', new_column_name='task_tags')


def downgrade():
    # Rename column back from task_tags to task_type
    op.alter_column('cron_task', 'task_tags', new_column_name='task_type')
