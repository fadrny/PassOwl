"""Recovery code, two-factor login, trusted devices and short-lived login tickets."""
import sqlalchemy as sa
from alembic import op

revision = '0003'
down_revision = '0002'
branch_labels = None
depends_on = None

USER_COLUMNS = (
    ('recovery_hash', sa.Text()),
    ('recovery_wrapped_vault_key', sa.Text()),
    ('recovery_created_at', sa.DateTime(timezone=True)),
    ('totp_secret', sa.Text()),
    ('totp_last_step', sa.Integer()),
)


def upgrade() -> None:
    for name, column_type in USER_COLUMNS:
        op.add_column('users', sa.Column(name, column_type, nullable=True))
    op.create_table('auth_tickets',
    sa.Column('token_hash', sa.String(length=64), nullable=False),
    sa.Column('user_id', sa.Integer(), nullable=True),
    sa.Column('purpose', sa.String(length=20), nullable=False),
    sa.Column('data', sa.Text(), nullable=True),
    sa.Column('expires_at', sa.DateTime(timezone=True), nullable=False),
    sa.ForeignKeyConstraint(['user_id'], ['users.id'], name=op.f('fk_auth_tickets_user_id'), ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('token_hash', name=op.f('pk_auth_tickets'))
    )
    op.create_index(op.f('ix_auth_tickets_expires_at'), 'auth_tickets', ['expires_at'], unique=False)
    op.create_index(op.f('ix_auth_tickets_user_id'), 'auth_tickets', ['user_id'], unique=False)
    op.create_table('trusted_devices',
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('user_id', sa.Integer(), nullable=False),
    sa.Column('token_hash', sa.String(length=64), nullable=False),
    sa.Column('name', sa.String(length=100), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.Column('last_used_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.Column('expires_at', sa.DateTime(timezone=True), nullable=False),
    sa.ForeignKeyConstraint(['user_id'], ['users.id'], name=op.f('fk_trusted_devices_user_id'), ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id', name=op.f('pk_trusted_devices')),
    sa.UniqueConstraint('token_hash', name=op.f('uq_trusted_devices_token_hash'))
    )
    op.create_index(op.f('ix_trusted_devices_user_id'), 'trusted_devices', ['user_id'], unique=False)


def downgrade() -> None:
    op.drop_table('trusted_devices')
    op.drop_table('auth_tickets')
    for name, _ in reversed(USER_COLUMNS):
        op.drop_column('users', name)
