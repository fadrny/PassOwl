"""Trash for credentials and notes. Existing rows stay as they are."""
import sqlalchemy as sa
from alembic import op

revision = '0002'
down_revision = '0001'
branch_labels = None
depends_on = None


def upgrade() -> None:
    for table in ('credentials', 'secure_notes'):
        op.add_column(table, sa.Column('deleted_at', sa.DateTime(timezone=True), nullable=True))


def downgrade() -> None:
    for table in ('credentials', 'secure_notes'):
        op.drop_column(table, 'deleted_at')
