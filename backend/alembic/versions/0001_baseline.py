"""Baseline for encryption v2.

It replaces the old schema and cannot read its data: reset the database first (see the README).
"""
import sqlalchemy as sa
from alembic import op

revision = '0001'
down_revision = None
branch_labels = None
depends_on = None

TABLES_WITH_UPDATED_AT = ("users", "credentials", "secure_notes", "password_categories", "shared_credentials")

STATISTICS_VIEW = """
CREATE VIEW user_statistics_view AS
SELECT
    u.id AS user_id,
    u.username,
    u.created_at,
    (SELECT COUNT(*) FROM credentials WHERE user_id = u.id) AS credentials_count,
    (SELECT COUNT(*) FROM secure_notes WHERE user_id = u.id) AS secure_notes_count,
    (SELECT COUNT(*) FROM shared_credentials WHERE owner_user_id = u.id) AS shared_out_count,
    (SELECT COUNT(*) FROM shared_credentials WHERE recipient_user_id = u.id) AS shared_in_count
FROM users u
ORDER BY u.username
"""

UPDATED_AT_FUNCTION = """
CREATE FUNCTION update_updated_at_column() RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql
"""

CLEANUP_PROCEDURE = """
CREATE PROCEDURE cleanup_audit_logs(older_than_days INT) LANGUAGE plpgsql AS $$
BEGIN
    DELETE FROM audit_logs WHERE created_at < NOW() - make_interval(days => older_than_days);
END;
$$
"""


def upgrade() -> None:
    op.create_table('rate_limits',
    sa.Column('bucket', sa.String(length=64), nullable=False),
    sa.Column('hits', sa.Integer(), nullable=False),
    sa.Column('expires_at', sa.DateTime(timezone=True), nullable=False),
    sa.PrimaryKeyConstraint('bucket', name=op.f('pk_rate_limits'))
    )
    op.create_index(op.f('ix_rate_limits_expires_at'), 'rate_limits', ['expires_at'], unique=False)
    op.create_table('roles',
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('name', sa.String(length=50), nullable=False),
    sa.PrimaryKeyConstraint('id', name=op.f('pk_roles')),
    sa.UniqueConstraint('name', name=op.f('uq_roles_name'))
    )
    op.create_table('users',
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('username', sa.String(length=32), nullable=False),
    sa.Column('auth_hash', sa.Text(), nullable=False),
    sa.Column('kdf_salt', sa.Text(), nullable=False),
    sa.Column('kdf_iterations', sa.Integer(), nullable=False),
    sa.Column('wrapped_vault_key', sa.Text(), nullable=False),
    sa.Column('encryption_public_key', sa.Text(), nullable=False),
    sa.Column('signing_public_key', sa.Text(), nullable=False),
    sa.Column('encrypted_private_keys', sa.Text(), nullable=False),
    sa.Column('contacts', sa.Text(), nullable=False),
    sa.Column('contacts_version', sa.Integer(), server_default='1', nullable=False),
    sa.Column('token_version', sa.Integer(), server_default='0', nullable=False),
    sa.Column('avatar_url', sa.Text(), nullable=True),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.PrimaryKeyConstraint('id', name=op.f('pk_users')),
    sa.UniqueConstraint('username', name=op.f('uq_users_username'))
    )
    op.create_table('audit_logs',
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('user_id', sa.Integer(), nullable=True),
    sa.Column('action', sa.String(length=100), nullable=False),
    sa.Column('resource_type', sa.String(length=50), nullable=True),
    sa.Column('resource_id', sa.String(length=50), nullable=True),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.ForeignKeyConstraint(['user_id'], ['users.id'], name=op.f('fk_audit_logs_user_id'), ondelete='SET NULL'),
    sa.PrimaryKeyConstraint('id', name=op.f('pk_audit_logs'))
    )
    op.create_index(op.f('ix_audit_logs_created_at'), 'audit_logs', ['created_at'], unique=False)
    op.create_index(op.f('ix_audit_logs_user_id'), 'audit_logs', ['user_id'], unique=False)
    op.create_table('credentials',
    sa.Column('id', sa.Uuid(), nullable=False),
    sa.Column('user_id', sa.Integer(), nullable=False),
    sa.Column('meta', sa.Text(), nullable=False),
    sa.Column('secret', sa.Text(), nullable=False),
    sa.Column('version', sa.Integer(), server_default='1', nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.ForeignKeyConstraint(['user_id'], ['users.id'], name=op.f('fk_credentials_user_id'), ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id', name=op.f('pk_credentials'))
    )
    op.create_index(op.f('ix_credentials_user_id'), 'credentials', ['user_id'], unique=False)
    op.create_table('password_categories',
    sa.Column('id', sa.Uuid(), nullable=False),
    sa.Column('user_id', sa.Integer(), nullable=False),
    sa.Column('data', sa.Text(), nullable=False),
    sa.Column('version', sa.Integer(), server_default='1', nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.ForeignKeyConstraint(['user_id'], ['users.id'], name=op.f('fk_password_categories_user_id'), ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id', name=op.f('pk_password_categories'))
    )
    op.create_index(op.f('ix_password_categories_user_id'), 'password_categories', ['user_id'], unique=False)
    op.create_table('secure_notes',
    sa.Column('id', sa.Uuid(), nullable=False),
    sa.Column('user_id', sa.Integer(), nullable=False),
    sa.Column('data', sa.Text(), nullable=False),
    sa.Column('version', sa.Integer(), server_default='1', nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.ForeignKeyConstraint(['user_id'], ['users.id'], name=op.f('fk_secure_notes_user_id'), ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id', name=op.f('pk_secure_notes'))
    )
    op.create_index(op.f('ix_secure_notes_user_id'), 'secure_notes', ['user_id'], unique=False)
    op.create_table('user_roles',
    sa.Column('user_id', sa.Integer(), nullable=False),
    sa.Column('role_id', sa.Integer(), nullable=False),
    sa.ForeignKeyConstraint(['role_id'], ['roles.id'], name=op.f('fk_user_roles_role_id'), ondelete='CASCADE'),
    sa.ForeignKeyConstraint(['user_id'], ['users.id'], name=op.f('fk_user_roles_user_id'), ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('user_id', 'role_id', name=op.f('pk_user_roles'))
    )
    op.create_table('credential_category_links',
    sa.Column('credential_id', sa.Uuid(), nullable=False),
    sa.Column('category_id', sa.Uuid(), nullable=False),
    sa.ForeignKeyConstraint(['category_id'], ['password_categories.id'], name=op.f('fk_credential_category_links_category_id'), ondelete='CASCADE'),
    sa.ForeignKeyConstraint(['credential_id'], ['credentials.id'], name=op.f('fk_credential_category_links_credential_id'), ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('credential_id', 'category_id', name=op.f('pk_credential_category_links'))
    )
    op.create_index(op.f('ix_credential_category_links_category_id'), 'credential_category_links', ['category_id'], unique=False)
    op.create_table('shared_credentials',
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('credential_id', sa.Uuid(), nullable=False),
    sa.Column('owner_user_id', sa.Integer(), nullable=False),
    sa.Column('recipient_user_id', sa.Integer(), nullable=False),
    sa.Column('encrypted_key', sa.Text(), nullable=False),
    sa.Column('data', sa.Text(), nullable=False),
    sa.Column('signature', sa.Text(), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.ForeignKeyConstraint(['credential_id'], ['credentials.id'], name=op.f('fk_shared_credentials_credential_id'), ondelete='CASCADE'),
    sa.ForeignKeyConstraint(['owner_user_id'], ['users.id'], name=op.f('fk_shared_credentials_owner_user_id'), ondelete='CASCADE'),
    sa.ForeignKeyConstraint(['recipient_user_id'], ['users.id'], name=op.f('fk_shared_credentials_recipient_user_id'), ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id', name=op.f('pk_shared_credentials')),
    sa.UniqueConstraint('credential_id', 'recipient_user_id', name=op.f('uq_shared_credentials_credential_id_recipient_user_id'))
    )
    op.create_index(op.f('ix_shared_credentials_owner_user_id'), 'shared_credentials', ['owner_user_id'], unique=False)
    op.create_index(op.f('ix_shared_credentials_recipient_user_id'), 'shared_credentials', ['recipient_user_id'], unique=False)

    op.execute("INSERT INTO roles (name) VALUES ('user'), ('admin')")
    op.execute(UPDATED_AT_FUNCTION)
    for table in TABLES_WITH_UPDATED_AT:
        op.execute(
            f"CREATE TRIGGER update_{table}_updated_at BEFORE UPDATE ON {table} "
            "FOR EACH ROW EXECUTE FUNCTION update_updated_at_column()"
        )
    op.execute(STATISTICS_VIEW)
    op.execute(CLEANUP_PROCEDURE)


def downgrade() -> None:
    op.execute("DROP PROCEDURE cleanup_audit_logs")
    op.execute("DROP VIEW user_statistics_view")
    op.drop_index(op.f('ix_shared_credentials_recipient_user_id'), table_name='shared_credentials')
    op.drop_index(op.f('ix_shared_credentials_owner_user_id'), table_name='shared_credentials')
    op.drop_table('shared_credentials')
    op.drop_index(op.f('ix_credential_category_links_category_id'), table_name='credential_category_links')
    op.drop_table('credential_category_links')
    op.drop_table('user_roles')
    op.drop_index(op.f('ix_secure_notes_user_id'), table_name='secure_notes')
    op.drop_table('secure_notes')
    op.drop_index(op.f('ix_password_categories_user_id'), table_name='password_categories')
    op.drop_table('password_categories')
    op.drop_index(op.f('ix_credentials_user_id'), table_name='credentials')
    op.drop_table('credentials')
    op.drop_index(op.f('ix_audit_logs_user_id'), table_name='audit_logs')
    op.drop_index(op.f('ix_audit_logs_created_at'), table_name='audit_logs')
    op.drop_table('audit_logs')
    op.drop_table('users')
    op.drop_table('roles')
    op.drop_index(op.f('ix_rate_limits_expires_at'), table_name='rate_limits')
    op.drop_table('rate_limits')
    op.execute("DROP FUNCTION update_updated_at_column")
