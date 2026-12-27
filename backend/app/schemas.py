from datetime import datetime
from typing import Annotated, ForwardRef, List, Optional

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, StringConstraints

# Bounds for everything a client can store. Ciphertext limits leave room for base64 overhead.
NewUsername = Annotated[
    str,
    StringConstraints(strip_whitespace=True, to_lower=True, pattern=r"^[a-z0-9._-]{3,32}$"),
]
LookupUsername = Annotated[str, StringConstraints(strip_whitespace=True, max_length=64)]
ShortText = Annotated[str, StringConstraints(max_length=512)]
KeyText = Annotated[str, StringConstraints(max_length=8192)]
CipherText = Annotated[str, StringConstraints(max_length=1_500_000)]
Iv = Annotated[str, StringConstraints(max_length=24)]


def _http_url(value: Optional[str]) -> Optional[str]:
    if value and not value.lower().startswith(("http://", "https://")):
        raise ValueError("Only http and https addresses are allowed")
    return value


WebUrl = Annotated[Optional[str], Field(max_length=2048), AfterValidator(_http_url)]
CategoryName = Annotated[str, StringConstraints(min_length=1, max_length=100)]
ColorHex = Annotated[str, StringConstraints(pattern=r"^#[0-9A-Fa-f]{6}$")]
CategoryIds = Annotated[List[int], Field(max_length=50)]


# Forward reference declarations
RoleRef = ForwardRef('Role')
PasswordCategoryRef = ForwardRef('PasswordCategory')


# User schemas
class UserBase(BaseModel):
    username: str


class UserCreate(BaseModel):
    username: NewUsername
    login_password_hash: ShortText
    login_salt: ShortText
    encryption_salt: ShortText
    public_key: KeyText
    encrypted_private_key: KeyText


class UserLogin(BaseModel):
    username: LookupUsername
    login_password_hash: ShortText


class UserUpdate(BaseModel):
    avatar_url: ShortText


# Role schemas
class RoleBase(BaseModel):
    name: str


class Role(RoleBase):
    model_config = ConfigDict(from_attributes=True)

    id: int


# User schema with roles (defined after Role)
class User(UserBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    avatar_url: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    roles: List[Role] = []


class CurrentUser(User):
    """Only ever returned to the account's owner."""
    encrypted_private_key: str


# PasswordCategory schemas
class PasswordCategoryBase(BaseModel):
    name: str
    color_hex: Optional[str] = None


class PasswordCategoryCreate(BaseModel):
    name: CategoryName
    color_hex: Optional[ColorHex] = None


class PasswordCategoryUpdate(BaseModel):
    name: Optional[CategoryName] = None
    color_hex: Optional[ColorHex] = None


class PasswordCategory(PasswordCategoryBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    created_at: datetime
    updated_at: datetime


# Credential schemas (defined after PasswordCategory)
class CredentialBase(BaseModel):
    title: str
    url: Optional[str] = None
    username: str
    encrypted_data: str
    encryption_iv: str


class CredentialCreate(BaseModel):
    title: ShortText
    url: WebUrl = None
    username: ShortText
    encrypted_data: CipherText
    encryption_iv: Iv
    category_ids: CategoryIds = []


class CredentialUpdate(BaseModel):
    title: Optional[ShortText] = None
    url: WebUrl = None
    username: Optional[ShortText] = None
    encrypted_data: Optional[CipherText] = None
    encryption_iv: Optional[Iv] = None
    category_ids: Optional[CategoryIds] = None


class Credential(CredentialBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    created_at: datetime
    updated_at: datetime
    categories: List[PasswordCategory] = []


# SecureNote schemas
class SecureNoteBase(BaseModel):
    encrypted_title: str
    encrypted_content: str
    encryption_iv: str


class SecureNoteCreate(BaseModel):
    encrypted_title: KeyText
    encrypted_content: CipherText
    encryption_iv: Iv


class SecureNoteUpdate(BaseModel):
    encrypted_title: Optional[KeyText] = None
    encrypted_content: Optional[CipherText] = None
    encryption_iv: Optional[Iv] = None


class SecureNote(SecureNoteBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    created_at: datetime
    updated_at: datetime


# AuditLog schemas
class AuditLogBase(BaseModel):
    action: str
    resource_type: Optional[str] = None
    resource_id: Optional[str] = None
    details: Optional[str] = None


class AuditLog(AuditLogBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: Optional[int] = None
    username: Optional[str] = None
    created_at: datetime


# Token schemas
class Token(BaseModel):
    access_token: str
    token_type: str


# Additional schemas for salt endpoint
class UserSalts(BaseModel):
    login_salt: str
    encryption_salt: str


# Schémata pro sdílení
class SharedCredentialCreate(BaseModel):
    credential_id: int
    recipient_user_id: int
    encrypted_sharing_key: KeyText
    encrypted_shared_data: CipherText
    sharing_iv: Iv


class SharedCredentialResponse(BaseModel):
    id: int
    credential_id: int
    owner_user_id: int
    recipient_user_id: int
    encrypted_sharing_key: str
    encrypted_shared_data: str
    sharing_iv: str
    created_at: datetime

    # Informace o původním heslu (nešifrované údaje z původního hesla)
    credential_title: str
    credential_url: Optional[str] = None
    credential_username: str
    owner_username: str

    model_config = ConfigDict(from_attributes=True)


# Nové schéma pro získání veřejného klíče
class UserPublicKey(BaseModel):
    id: int
    username: str
    public_key: str

    model_config = ConfigDict(from_attributes=True)


# Schéma pro aktualizaci sdíleného hesla
class SharedCredentialUpdate(BaseModel):
    encrypted_sharing_key: KeyText
    encrypted_shared_data: CipherText
    sharing_iv: Iv


# Schéma pro uživatele se kterým je sdíleno heslo
class SharedUserResponse(BaseModel):
    id: int
    username: str
    shared_credential_id: int
    encrypted_sharing_key: str
    encrypted_shared_data: str
    sharing_iv: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


# Pagination response schemas with total count
class CredentialListResponse(BaseModel):
    items: List[Credential]
    total: int


class SharedCredentialListResponse(BaseModel):
    items: List[SharedCredentialResponse]
    total: int


class SecureNoteListResponse(BaseModel):
    items: List[SecureNote]
    total: int


# User stats schema
class UserStats(BaseModel):
    own_credentials_count: int
    shared_credentials_count: int
    secure_notes_count: int
    categories_count: int
