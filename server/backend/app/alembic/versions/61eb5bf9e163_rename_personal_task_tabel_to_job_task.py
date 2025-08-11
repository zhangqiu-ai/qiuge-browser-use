"""rename personal_task tabel to job_task

Revision ID: 61eb5bf9e163
Revises: 435324c3ea20
Create Date: 2025-08-11 22:11:19.756184

"""
from alembic import op
import sqlalchemy as sa
import sqlmodel.sql.sqltypes
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision = '61eb5bf9e163'
down_revision = '435324c3ea20'
branch_labels = None
depends_on = None



def upgrade():
    op.rename_table('personal_task', 'job_task')

def downgrade():
    op.rename_table('job_task', 'personal_task')
