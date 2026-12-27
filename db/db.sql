-- Database schema for reference. Generated from the Alembic migrations, do not edit or run it:
--   cd backend && alembic upgrade head --sql > ../db/db.sql
BEGIN;

CREATE TABLE alembic_version (
    version_num VARCHAR(32) NOT NULL, 
    CONSTRAINT alembic_version_pkc PRIMARY KEY (version_num)
);

-- Running upgrade  -> 0001

CREATE TABLE rate_limits (
    bucket VARCHAR(64) NOT NULL, 
    hits INTEGER NOT NULL, 
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    CONSTRAINT pk_rate_limits PRIMARY KEY (bucket)
);

CREATE INDEX ix_rate_limits_expires_at ON rate_limits (expires_at);

CREATE TABLE roles (
    id SERIAL NOT NULL, 
    name VARCHAR(50) NOT NULL, 
    CONSTRAINT pk_roles PRIMARY KEY (id), 
    CONSTRAINT uq_roles_name UNIQUE (name)
);

CREATE TABLE users (
    id SERIAL NOT NULL, 
    username VARCHAR(32) NOT NULL, 
    auth_hash TEXT NOT NULL, 
    kdf_salt TEXT NOT NULL, 
    kdf_iterations INTEGER NOT NULL, 
    wrapped_vault_key TEXT NOT NULL, 
    encryption_public_key TEXT NOT NULL, 
    signing_public_key TEXT NOT NULL, 
    encrypted_private_keys TEXT NOT NULL, 
    contacts TEXT NOT NULL, 
    contacts_version INTEGER DEFAULT '1' NOT NULL, 
    token_version INTEGER DEFAULT '0' NOT NULL, 
    avatar_url TEXT, 
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
    CONSTRAINT pk_users PRIMARY KEY (id), 
    CONSTRAINT uq_users_username UNIQUE (username)
);

CREATE TABLE audit_logs (
    id SERIAL NOT NULL, 
    user_id INTEGER, 
    action VARCHAR(100) NOT NULL, 
    resource_type VARCHAR(50), 
    resource_id VARCHAR(50), 
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
    CONSTRAINT pk_audit_logs PRIMARY KEY (id), 
    CONSTRAINT fk_audit_logs_user_id FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE SET NULL
);

CREATE INDEX ix_audit_logs_created_at ON audit_logs (created_at);

CREATE INDEX ix_audit_logs_user_id ON audit_logs (user_id);

CREATE TABLE credentials (
    id UUID NOT NULL, 
    user_id INTEGER NOT NULL, 
    meta TEXT NOT NULL, 
    secret TEXT NOT NULL, 
    version INTEGER DEFAULT '1' NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
    CONSTRAINT pk_credentials PRIMARY KEY (id), 
    CONSTRAINT fk_credentials_user_id FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX ix_credentials_user_id ON credentials (user_id);

CREATE TABLE password_categories (
    id UUID NOT NULL, 
    user_id INTEGER NOT NULL, 
    data TEXT NOT NULL, 
    version INTEGER DEFAULT '1' NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
    CONSTRAINT pk_password_categories PRIMARY KEY (id), 
    CONSTRAINT fk_password_categories_user_id FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX ix_password_categories_user_id ON password_categories (user_id);

CREATE TABLE secure_notes (
    id UUID NOT NULL, 
    user_id INTEGER NOT NULL, 
    data TEXT NOT NULL, 
    version INTEGER DEFAULT '1' NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
    CONSTRAINT pk_secure_notes PRIMARY KEY (id), 
    CONSTRAINT fk_secure_notes_user_id FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX ix_secure_notes_user_id ON secure_notes (user_id);

CREATE TABLE user_roles (
    user_id INTEGER NOT NULL, 
    role_id INTEGER NOT NULL, 
    CONSTRAINT pk_user_roles PRIMARY KEY (user_id, role_id), 
    CONSTRAINT fk_user_roles_role_id FOREIGN KEY(role_id) REFERENCES roles (id) ON DELETE CASCADE, 
    CONSTRAINT fk_user_roles_user_id FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE credential_category_links (
    credential_id UUID NOT NULL, 
    category_id UUID NOT NULL, 
    CONSTRAINT pk_credential_category_links PRIMARY KEY (credential_id, category_id), 
    CONSTRAINT fk_credential_category_links_category_id FOREIGN KEY(category_id) REFERENCES password_categories (id) ON DELETE CASCADE, 
    CONSTRAINT fk_credential_category_links_credential_id FOREIGN KEY(credential_id) REFERENCES credentials (id) ON DELETE CASCADE
);

CREATE INDEX ix_credential_category_links_category_id ON credential_category_links (category_id);

CREATE TABLE shared_credentials (
    id SERIAL NOT NULL, 
    credential_id UUID NOT NULL, 
    owner_user_id INTEGER NOT NULL, 
    recipient_user_id INTEGER NOT NULL, 
    encrypted_key TEXT NOT NULL, 
    data TEXT NOT NULL, 
    signature TEXT NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
    CONSTRAINT pk_shared_credentials PRIMARY KEY (id), 
    CONSTRAINT fk_shared_credentials_credential_id FOREIGN KEY(credential_id) REFERENCES credentials (id) ON DELETE CASCADE, 
    CONSTRAINT fk_shared_credentials_owner_user_id FOREIGN KEY(owner_user_id) REFERENCES users (id) ON DELETE CASCADE, 
    CONSTRAINT fk_shared_credentials_recipient_user_id FOREIGN KEY(recipient_user_id) REFERENCES users (id) ON DELETE CASCADE, 
    CONSTRAINT uq_shared_credentials_credential_id_recipient_user_id UNIQUE (credential_id, recipient_user_id)
);

CREATE INDEX ix_shared_credentials_owner_user_id ON shared_credentials (owner_user_id);

CREATE INDEX ix_shared_credentials_recipient_user_id ON shared_credentials (recipient_user_id);

INSERT INTO roles (name) VALUES ('user'), ('admin');

CREATE FUNCTION update_updated_at_column() RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_credentials_updated_at BEFORE UPDATE ON credentials FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_secure_notes_updated_at BEFORE UPDATE ON secure_notes FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_password_categories_updated_at BEFORE UPDATE ON password_categories FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_shared_credentials_updated_at BEFORE UPDATE ON shared_credentials FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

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
ORDER BY u.username;

CREATE PROCEDURE cleanup_audit_logs(older_than_days INT) LANGUAGE plpgsql AS $$
BEGIN
    DELETE FROM audit_logs WHERE created_at < NOW() - make_interval(days => older_than_days);
END;
$$;

INSERT INTO alembic_version (version_num) VALUES ('0001') RETURNING alembic_version.version_num;

-- Running upgrade 0001 -> 0002

ALTER TABLE credentials ADD COLUMN deleted_at TIMESTAMP WITH TIME ZONE;

ALTER TABLE secure_notes ADD COLUMN deleted_at TIMESTAMP WITH TIME ZONE;

UPDATE alembic_version SET version_num='0002' WHERE alembic_version.version_num = '0001';

-- Running upgrade 0002 -> 0003

ALTER TABLE users ADD COLUMN recovery_hash TEXT;

ALTER TABLE users ADD COLUMN recovery_wrapped_vault_key TEXT;

ALTER TABLE users ADD COLUMN recovery_created_at TIMESTAMP WITH TIME ZONE;

ALTER TABLE users ADD COLUMN totp_secret TEXT;

ALTER TABLE users ADD COLUMN totp_last_step INTEGER;

CREATE TABLE auth_tickets (
    token_hash VARCHAR(64) NOT NULL, 
    user_id INTEGER, 
    purpose VARCHAR(20) NOT NULL, 
    data TEXT, 
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    CONSTRAINT pk_auth_tickets PRIMARY KEY (token_hash), 
    CONSTRAINT fk_auth_tickets_user_id FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX ix_auth_tickets_expires_at ON auth_tickets (expires_at);

CREATE INDEX ix_auth_tickets_user_id ON auth_tickets (user_id);

CREATE TABLE trusted_devices (
    id SERIAL NOT NULL, 
    user_id INTEGER NOT NULL, 
    token_hash VARCHAR(64) NOT NULL, 
    name VARCHAR(100) NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
    last_used_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    CONSTRAINT pk_trusted_devices PRIMARY KEY (id), 
    CONSTRAINT fk_trusted_devices_user_id FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE, 
    CONSTRAINT uq_trusted_devices_token_hash UNIQUE (token_hash)
);

CREATE INDEX ix_trusted_devices_user_id ON trusted_devices (user_id);

UPDATE alembic_version SET version_num='0003' WHERE alembic_version.version_num = '0002';

-- Running upgrade 0003 -> 0004

ALTER TABLE users ADD COLUMN passkey_handle VARCHAR(100);

ALTER TABLE users ADD CONSTRAINT uq_users_passkey_handle UNIQUE (passkey_handle);

CREATE TABLE passkeys (
    id SERIAL NOT NULL, 
    user_id INTEGER NOT NULL, 
    credential_id TEXT NOT NULL, 
    public_key TEXT NOT NULL, 
    sign_count BIGINT NOT NULL, 
    wrapped_vault_key TEXT, 
    name VARCHAR(100) NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
    last_used_at TIMESTAMP WITH TIME ZONE, 
    CONSTRAINT pk_passkeys PRIMARY KEY (id), 
    CONSTRAINT fk_passkeys_user_id FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE, 
    CONSTRAINT uq_passkeys_credential_id UNIQUE (credential_id)
);

CREATE INDEX ix_passkeys_user_id ON passkeys (user_id);

UPDATE alembic_version SET version_num='0004' WHERE alembic_version.version_num = '0003';

-- Running upgrade 0004 -> 0005

ALTER TABLE users ADD COLUMN avatar TEXT;

ALTER TABLE users DROP COLUMN avatar_url;

UPDATE alembic_version SET version_num='0005' WHERE alembic_version.version_num = '0004';

COMMIT;

