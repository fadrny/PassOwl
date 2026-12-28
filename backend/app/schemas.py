import base64
import binascii
import json
from datetime import datetime
from typing import Annotated, Any
from uuid import UUID

from pydantic import AfterValidator, BaseModel, BeforeValidator, ConfigDict, Field, StringConstraints

MIN_KDF_ITERATIONS = 600_000


def _base64(min_bytes: int, max_bytes: int):
    def check(value: str) -> str:
        try:
            size = len(base64.b64decode(value, validate=True))
        except (binascii.Error, ValueError):
            raise ValueError("Not valid base64") from None
        if not min_bytes <= size <= max_bytes:
            raise ValueError("Unexpected length")
        return value

    return Annotated[str, Field(max_length=max_bytes * 4 // 3 + 4), AfterValidator(check)]


def _envelope(max_length: int):
    """Encrypted data in our own format. The pattern also stops accidental plaintext."""
    pattern = r"^v2\.[A-Za-z0-9+/]{16}\.[A-Za-z0-9+/]{22,}={0,2}$"
    return Annotated[str, StringConstraints(max_length=max_length, pattern=pattern)]


def _normalize(value):
    return value.strip().lower() if isinstance(value, str) else value


LookupUsername = Annotated[str, BeforeValidator(_normalize), Field(max_length=64)]
NewUsername = Annotated[str, BeforeValidator(_normalize), Field(pattern=r"^[a-z0-9._-]{3,32}$")]
AuthKey = _base64(32, 32)
Salt = _base64(16, 16)


def _small_answer(value: dict) -> dict:
    # The library checks the content, this only keeps out absurd sizes
    if len(json.dumps(value)) > 20_000:
        raise ValueError("The passkey answer is too long")
    return value


Ticket = Annotated[str, Field(min_length=20, max_length=100)]
Code = Annotated[str, Field(pattern=r"^\d{6}$")]
DeviceName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
PasskeyAnswer = Annotated[dict[str, Any], AfterValidator(_small_answer)]
KdfIterations = Annotated[int, Field(ge=MIN_KDF_ITERATIONS, le=10_000_000)]
PublicKey = _base64(64, 1024)
SmallEnvelope = _envelope(16_000)
MetaEnvelope = _envelope(64_000)
SecretEnvelope = _envelope(400_000)
NoteEnvelope = _envelope(1_500_000)
ContactsEnvelope = _envelope(500_000)
# The browser shrinks the picture first, so this leaves plenty of room
AvatarEnvelope = _envelope(200_000)
Version = Annotated[int, Field(ge=1)]
CategoryIds = Annotated[list[UUID], Field(max_length=50)]


class FromRow(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class KdfParams(BaseModel):
    kdf_salt: str
    kdf_iterations: int


class UserCreate(BaseModel):
    username: NewUsername
    auth_key: AuthKey
    kdf_salt: Salt
    kdf_iterations: KdfIterations
    wrapped_vault_key: SmallEnvelope
    encryption_public_key: PublicKey
    signing_public_key: PublicKey
    encrypted_private_keys: SmallEnvelope
    contacts: ContactsEnvelope


class UserLogin(BaseModel):
    username: LookupUsername
    auth_key: AuthKey
    # From an earlier login, lets this device skip the second step
    device_token: Ticket | None = None


class CodeLogin(BaseModel):
    ticket: Ticket
    code: Code
    device_name: DeviceName
    remember: bool = False


class NewPassword(BaseModel):
    """New login key and the same vault key, wrapped by the new master password."""
    auth_key: AuthKey
    kdf_salt: Salt
    kdf_iterations: KdfIterations
    wrapped_vault_key: SmallEnvelope


class PasswordChange(NewPassword):
    current_auth_key: AuthKey


class PasswordConfirmation(BaseModel):
    auth_key: AuthKey


class NewRecovery(BaseModel):
    recovery_key: AuthKey
    recovery_wrapped_vault_key: SmallEnvelope


class RecoveryCode(NewRecovery):
    auth_key: AuthKey


class RecoveryLogin(BaseModel):
    """The recovery code instead of the second step."""
    ticket: Ticket
    recovery_key: AuthKey


class RecoveryStart(BaseModel):
    username: LookupUsername
    recovery_key: AuthKey


class RecoveryStarted(BaseModel):
    ticket: str
    recovery_wrapped_vault_key: str


class RecoveryFinish(NewPassword, NewRecovery):
    ticket: Ticket


class TwoFactorSetup(BaseModel):
    auth_key: AuthKey
    # Generated in the browser, so there is no half-finished setup to remember
    secret: Annotated[str, Field(pattern=r"^(?:[A-Z2-7]{8}){4,8}$")]
    code: Code


class Role(FromRow):
    id: int
    name: str


class User(FromRow):
    id: int
    username: str
    created_at: datetime
    roles: list[Role] = []


class PasskeyOptions(BaseModel):
    """What the browser passes to WebAuthn, and the ticket to send back with the answer."""
    ticket: str
    options: dict[str, Any]


class PasskeyCreate(BaseModel):
    ticket: Ticket
    credential: PasskeyAnswer
    name: DeviceName
    # Missing when the authenticator cannot produce a secret
    wrapped_vault_key: SmallEnvelope | None = None


class PasskeyLoginStart(BaseModel):
    login_ticket: Ticket | None = None


class PasskeyLogin(BaseModel):
    ticket: Ticket
    credential: PasskeyAnswer
    # Only when the passkey is the second step after the password
    login_ticket: Ticket | None = None
    device_name: DeviceName
    remember: bool = False


class Passkey(FromRow):
    id: int
    name: str
    opens_vault: bool
    created_at: datetime
    last_used_at: datetime | None


class Account(User):
    """A user's own account, with details others do not see."""
    two_factor: bool
    recovery_created_at: datetime | None
    passkey_count: int


class WrappedVaultKey(FromRow):
    wrapped_vault_key: str


class UserKeys(FromRow):
    """Only ever returned to the account's owner."""
    wrapped_vault_key: str
    encryption_public_key: str
    signing_public_key: str
    encrypted_private_keys: str


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"  # noqa: S105 - not a secret
    expires_in: int


class Session(Token):
    user: Account
    keys: UserKeys
    # Only after a second step: send it with the next login to skip that step
    device_token: str | None = None
    # Only after a login with a passkey: the vault key it opens
    passkey_vault_key: str | None = None


class SecondStep(BaseModel):
    """The password was right, the login continues with a code or a passkey."""
    ticket: str
    has_passkey: bool


class TrustedDevice(FromRow):
    id: int
    name: str
    created_at: datetime
    last_used_at: datetime
    expires_at: datetime


class Activity(FromRow):
    id: int
    action: str
    created_at: datetime


class AvatarUpdate(BaseModel):
    avatar: AvatarEnvelope


class Avatar(BaseModel):
    avatar: str | None


class ContactsUpdate(BaseModel):
    contacts: ContactsEnvelope
    version: Version


class Contacts(BaseModel):
    contacts: str
    version: int


class PublicKeys(FromRow):
    id: int
    username: str
    encryption_public_key: str
    signing_public_key: str


class Item(FromRow):
    """A note or a category."""
    id: UUID
    data: str
    version: int
    created_at: datetime
    updated_at: datetime


class Note(Item):
    deleted_at: datetime | None


class NoteCreate(BaseModel):
    id: UUID
    data: NoteEnvelope


class NoteUpdate(BaseModel):
    data: NoteEnvelope
    version: Version


class CategoryCreate(BaseModel):
    id: UUID
    data: SmallEnvelope


class CategoryUpdate(BaseModel):
    data: SmallEnvelope
    version: Version


class ShareData(BaseModel):
    recipient_user_id: int
    encrypted_key: _base64(384, 384)
    data: SecretEnvelope
    signature: _base64(64, 64)


class ShareCreate(ShareData):
    credential_id: UUID
    # The version the shared copy was made from
    credential_version: Version


class CredentialCreate(BaseModel):
    id: UUID
    meta: MetaEnvelope
    secret: SecretEnvelope
    category_ids: CategoryIds = []


class CredentialImport(BaseModel):
    items: Annotated[list[CredentialCreate], Field(min_length=1, max_length=100)]


class CredentialUpdate(BaseModel):
    """Replaces the whole credential, including every shared copy."""
    version: Version
    meta: MetaEnvelope
    secret: SecretEnvelope
    category_ids: CategoryIds
    shares: Annotated[list[ShareData], Field(max_length=100)]


class Credential(FromRow):
    id: UUID
    meta: str
    secret: str
    version: int
    category_ids: list[UUID]
    created_at: datetime
    updated_at: datetime
    deleted_at: datetime | None


class SentShare(BaseModel):
    id: int
    credential_id: UUID
    recipient: PublicKeys
    created_at: datetime


class ReceivedShare(BaseModel):
    id: int
    credential_id: UUID
    sender: PublicKeys
    encrypted_key: str
    data: str
    signature: str
    created_at: datetime
    updated_at: datetime


class Shares(BaseModel):
    sent: list[SentShare]
    received: list[ReceivedShare]


class AuditLog(FromRow):
    id: int
    user_id: int | None = None
    username: str | None = None
    action: str
    resource_type: str | None = None
    resource_id: str | None = None
    created_at: datetime
