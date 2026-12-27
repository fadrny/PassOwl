-- PassOwl Database Schema
-- Drop existing tables if they exist (for clean setup)
DROP TABLE IF EXISTS shared_credentials CASCADE;
DROP TABLE IF EXISTS credential_category_links CASCADE;
DROP TABLE IF EXISTS user_roles CASCADE;
DROP TABLE IF EXISTS credentials CASCADE;
DROP TABLE IF EXISTS secure_notes CASCADE;
DROP TABLE IF EXISTS password_categories CASCADE;
DROP TABLE IF EXISTS users CASCADE;
DROP TABLE IF EXISTS roles CASCADE;
DROP TABLE IF EXISTS audit_logs CASCADE;
DROP TABLE IF EXISTS rate_limits CASCADE;

-- Create roles table
CREATE TABLE roles (
    id SERIAL PRIMARY KEY,
    name VARCHAR NOT NULL UNIQUE,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create users table 
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    username VARCHAR NOT NULL UNIQUE,
    login_password_hash VARCHAR NOT NULL,
    login_salt VARCHAR NOT NULL,
    encryption_salt VARCHAR NOT NULL,
    avatar_url TEXT,
    public_key TEXT, -- RSA/ECC veřejný klíč pro sdílení
    encrypted_private_key TEXT, -- Privátní klíč zašifrovaný master heslem
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create user_roles junction table
CREATE TABLE user_roles (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_id INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    PRIMARY KEY (user_id, role_id)
);

-- Create password_categories table
CREATE TABLE password_categories (
    id SERIAL PRIMARY KEY,
    name VARCHAR NOT NULL,
    color_hex VARCHAR(7),
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(name, user_id)
);

-- Create credentials table
CREATE TABLE credentials (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    url TEXT,
    username TEXT NOT NULL,
    encrypted_data TEXT NOT NULL,
    encryption_iv VARCHAR(24) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create credential_category_links junction table
CREATE TABLE credential_category_links (
    credential_id INTEGER NOT NULL REFERENCES credentials(id) ON DELETE CASCADE,
    category_id INTEGER NOT NULL REFERENCES password_categories(id) ON DELETE CASCADE,
    PRIMARY KEY (credential_id, category_id)
);

-- Create shared_credentials table
CREATE TABLE shared_credentials (
    id SERIAL PRIMARY KEY,
    credential_id INTEGER NOT NULL REFERENCES credentials(id) ON DELETE CASCADE,
    owner_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    recipient_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    encrypted_sharing_key TEXT NOT NULL, -- sharing_key zašifrovaný veřejným klíčem příjemce
    encrypted_shared_data TEXT NOT NULL, -- data hesla zašifrovaná sharing_key
    sharing_iv VARCHAR(24) NOT NULL, -- IV pro dešifrování shared_data
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    -- Zabránit duplicitnímu sdílení stejného hesla stejnému uživateli
    UNIQUE(credential_id, recipient_user_id)
);

CREATE TABLE audit_logs
(
    id SERIAL PRIMARY KEY,
    user_id       integer,
    action        VARCHAR(100) NOT NULL,
    resource_type VARCHAR(50),
    resource_id   VARCHAR(50),
    details       TEXT,
    created_at    TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX ix_audit_logs_id ON audit_logs(id);

-- Attempt counters for rate limiting, the bucket is a keyed hash
CREATE TABLE rate_limits (
    bucket VARCHAR(64) PRIMARY KEY,
    hits INTEGER NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX ix_rate_limits_expires_at ON rate_limits(expires_at);

-- Create secure_notes table
CREATE TABLE secure_notes (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    encrypted_title TEXT NOT NULL,
    encrypted_content TEXT NOT NULL,
    encryption_iv VARCHAR(24) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for better performance
CREATE INDEX idx_users_username ON users(username);
CREATE INDEX idx_credentials_user_id ON credentials(user_id);
CREATE INDEX idx_password_categories_user_id ON password_categories(user_id);
CREATE INDEX idx_secure_notes_user_id ON secure_notes(user_id);
CREATE INDEX idx_shared_credentials_owner ON shared_credentials(owner_user_id);
CREATE INDEX idx_shared_credentials_recipient ON shared_credentials(recipient_user_id);
CREATE INDEX idx_shared_credentials_credential ON shared_credentials(credential_id);

-- Insert default roles
INSERT INTO roles (name, description) VALUES 
    ('user', 'Standard user role'),
    ('admin', 'Administrator role with elevated privileges');


-- Add trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
   NEW.updated_at = NOW();
   RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_roles_updated_at BEFORE UPDATE ON roles FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_password_categories_updated_at BEFORE UPDATE ON password_categories FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_credentials_updated_at BEFORE UPDATE ON credentials FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_secure_notes_updated_at BEFORE UPDATE ON secure_notes FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();


-- View for user statistics
CREATE OR REPLACE VIEW user_statistics_view AS
SELECT
    u.id AS user_id,
    u.username,
    u.created_at,
    (SELECT COUNT(*) FROM credentials WHERE user_id = u.id) AS credentials_count,
    (SELECT COUNT(*) FROM secure_notes WHERE user_id = u.id) AS secure_notes_count,
    (SELECT COUNT(*) FROM shared_credentials WHERE owner_user_id = u.id) AS shared_out_count,
    (SELECT COUNT(*) FROM shared_credentials WHERE recipient_user_id = u.id) AS shared_in_count
FROM
    users u
ORDER BY
    u.username;


-- Create a procedure to clean up old audit logs
-- Should be run periodically via a pgcron job or similar scheduler (for simplicity not implemented rn)
CREATE OR REPLACE PROCEDURE cleanup_audit_logs(older_than_days INT)
LANGUAGE plpgsql
AS $$
BEGIN
    DELETE FROM audit_logs
    WHERE created_at < NOW() - (older_than_days || ' days')::INTERVAL;

    RAISE NOTICE 'Deleted audit logs older than % days.', older_than_days;
END;
$$;


-- stats_user
CREATE ROLE stats_user LOGIN PASSWORD ''; -- Should be set to password
GRANT CONNECT ON DATABASE neondb TO stats_user;
GRANT USAGE ON SCHEMA public TO stats_user;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM stats_user;
GRANT SELECT ON user_statistics_view TO stats_user;
