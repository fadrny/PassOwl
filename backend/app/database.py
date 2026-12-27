"""Tables and the database session.

Everything a user stores is an encrypted envelope (`v2.<iv>.<ciphertext>`) made in the browser.
What stays readable here: usernames, who shares with whom, counts, sizes, timestamps and which
category an item belongs to.

`updated_at` is maintained by database triggers, see the Alembic migrations.
"""
import uuid
from datetime import datetime

from sqlalchemy import (
    BigInteger,
    Column,
    DateTime,
    ForeignKey,
    MetaData,
    String,
    Table,
    Text,
    UniqueConstraint,
    create_engine,
    func,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship, sessionmaker

from .config import get_settings

engine = create_engine(
    get_settings().database_url,
    pool_pre_ping=True,  # Should handle scale-to-zero
    # Connection poolers such as Neon's may hand a prepared statement to a different server connection
    connect_args={"connect_timeout": 30, "prepare_threshold": None},
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    # Fixed constraint names, so later migrations can refer to them
    metadata = MetaData(naming_convention={
        "ix": "ix_%(table_name)s_%(column_0_name)s",
        "uq": "uq_%(table_name)s_%(column_0_N_name)s",
        "fk": "fk_%(table_name)s_%(column_0_name)s",
        "pk": "pk_%(table_name)s",
    })
    type_annotation_map = {str: Text, datetime: DateTime(timezone=True)}


def _created():
    return mapped_column(server_default=func.now())


def _user_id():
    return mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)


user_roles = Table(
    "user_roles", Base.metadata,
    Column("user_id", ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
    Column("role_id", ForeignKey("roles.id", ondelete="CASCADE"), primary_key=True),
)

credential_category_links = Table(
    "credential_category_links", Base.metadata,
    Column("credential_id", ForeignKey("credentials.id", ondelete="CASCADE"), primary_key=True),
    Column("category_id", ForeignKey("password_categories.id", ondelete="CASCADE"), primary_key=True, index=True),
)


class Role(Base):
    __tablename__ = "roles"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(50), unique=True)


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(String(32), unique=True)
    # Argon2id of the auth key. The auth key itself is derived in the browser.
    auth_hash: Mapped[str]
    kdf_salt: Mapped[str]
    kdf_iterations: Mapped[int]
    wrapped_vault_key: Mapped[str]
    encryption_public_key: Mapped[str]
    signing_public_key: Mapped[str]
    encrypted_private_keys: Mapped[str]
    # Fingerprints of people this user shares with, remembered on first use
    contacts: Mapped[str]
    contacts_version: Mapped[int] = mapped_column(server_default="1")
    # Raising it invalidates every token issued before
    token_version: Mapped[int] = mapped_column(server_default="0")
    # Encrypted. Loaded only when asked for, every request reads the rest of this row
    avatar: Mapped[str | None] = mapped_column(deferred=True)
    # Argon2id of a key derived from the recovery code, and the vault key wrapped by another one
    recovery_hash: Mapped[str | None]
    recovery_wrapped_vault_key: Mapped[str | None]
    recovery_created_at: Mapped[datetime | None]
    # Encrypted, see two_factor.py. The last used time step stops a code from working twice.
    totp_secret: Mapped[str | None]
    totp_last_step: Mapped[int | None]
    # Identifies the user to authenticators, see passkeys.py
    passkey_handle: Mapped[str | None] = mapped_column(String(100), unique=True)
    created_at: Mapped[datetime] = _created()
    updated_at: Mapped[datetime] = _created()

    roles: Mapped[list[Role]] = relationship(secondary=user_roles, order_by=Role.id)

    passkeys: Mapped[list["Passkey"]] = relationship(
        back_populates="user", order_by="Passkey.id", passive_deletes=True,
    )

    @property
    def passkey_count(self) -> int:
        return len(self.passkeys)

    @property
    def two_factor(self) -> bool:
        return self.totp_secret is not None


class Credential(Base):
    __tablename__ = "credentials"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True)
    user_id: Mapped[int] = _user_id()
    meta: Mapped[str]  # what the list shows: title, username, addresses
    # password, notes, fields, code key and old passwords. Separate, so that listing never decrypts it
    secret: Mapped[str]
    version: Mapped[int] = mapped_column(server_default="1")
    deleted_at: Mapped[datetime | None]  # in the trash since then
    created_at: Mapped[datetime] = _created()
    updated_at: Mapped[datetime] = _created()

    categories: Mapped[list["PasswordCategory"]] = relationship(secondary=credential_category_links)
    shares: Mapped[list["SharedCredential"]] = relationship(back_populates="credential", passive_deletes=True)

    @property
    def category_ids(self) -> list[uuid.UUID]:
        return [category.id for category in self.categories]


class SecureNote(Base):
    __tablename__ = "secure_notes"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True)
    user_id: Mapped[int] = _user_id()
    data: Mapped[str]  # title, content
    version: Mapped[int] = mapped_column(server_default="1")
    deleted_at: Mapped[datetime | None]
    created_at: Mapped[datetime] = _created()
    updated_at: Mapped[datetime] = _created()


class PasswordCategory(Base):
    __tablename__ = "password_categories"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True)
    user_id: Mapped[int] = _user_id()
    data: Mapped[str]  # name, color
    version: Mapped[int] = mapped_column(server_default="1")
    created_at: Mapped[datetime] = _created()
    updated_at: Mapped[datetime] = _created()


class SharedCredential(Base):
    """A copy of a credential, encrypted for the recipient and signed by the owner."""
    __tablename__ = "shared_credentials"
    __table_args__ = (UniqueConstraint("credential_id", "recipient_user_id"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    credential_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("credentials.id", ondelete="CASCADE"))
    owner_user_id: Mapped[int] = _user_id()
    recipient_user_id: Mapped[int] = _user_id()
    encrypted_key: Mapped[str]
    data: Mapped[str]
    signature: Mapped[str]
    created_at: Mapped[datetime] = _created()
    updated_at: Mapped[datetime] = _created()

    credential: Mapped[Credential] = relationship(back_populates="shares")
    owner: Mapped[User] = relationship(foreign_keys=[owner_user_id])
    recipient: Mapped[User] = relationship(foreign_keys=[recipient_user_id])


class AuthTicket(Base):
    """An unfinished login or recovery, see two_factor.py."""
    __tablename__ = "auth_tickets"

    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    purpose: Mapped[str] = mapped_column(String(20))
    data: Mapped[str | None]
    expires_at: Mapped[datetime] = mapped_column(index=True)


class TrustedDevice(Base):
    """A browser that skips the second login step."""
    __tablename__ = "trusted_devices"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = _user_id()
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    name: Mapped[str] = mapped_column(String(100))
    created_at: Mapped[datetime] = _created()
    last_used_at: Mapped[datetime] = _created()
    expires_at: Mapped[datetime]


class Passkey(Base):
    __tablename__ = "passkeys"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = _user_id()
    credential_id: Mapped[str] = mapped_column(unique=True)
    public_key: Mapped[str]
    sign_count: Mapped[int] = mapped_column(BigInteger)
    # Vault key wrapped by a secret only the passkey can produce. Without it the passkey
    # works as a second step only.
    wrapped_vault_key: Mapped[str | None]
    name: Mapped[str] = mapped_column(String(100))
    created_at: Mapped[datetime] = _created()
    last_used_at: Mapped[datetime | None]

    user: Mapped[User] = relationship(back_populates="passkeys")

    @property
    def opens_vault(self) -> bool:
        return self.wrapped_vault_key is not None


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), index=True)
    action: Mapped[str] = mapped_column(String(100))
    resource_type: Mapped[str | None] = mapped_column(String(50))
    resource_id: Mapped[str | None] = mapped_column(String(50))
    created_at: Mapped[datetime] = mapped_column(server_default=func.now(), index=True)

    user: Mapped[User | None] = relationship()

    @property
    def username(self) -> str | None:
        return self.user.username if self.user else None


class RateLimit(Base):
    """Attempt counters, see throttle.py. The bucket is a keyed hash."""
    __tablename__ = "rate_limits"

    bucket: Mapped[str] = mapped_column(String(64), primary_key=True)
    hits: Mapped[int]
    expires_at: Mapped[datetime] = mapped_column(index=True)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
