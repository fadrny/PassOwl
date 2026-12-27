import base64
import hashlib
import hmac
from datetime import datetime, timedelta, timezone
from threading import BoundedSemaphore

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import Argon2Error, InvalidHashError
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from . import database
from .config import get_settings
from .schemas import Token

# Fixed on purpose: the algorithm must never come from configuration or from the token.
ALGORITHM = "HS256"
# However active the user is, the master password is needed again after this time.
MAX_SESSION = timedelta(hours=12)

security = HTTPBearer()

# The browser already spent 600 000 PBKDF2 rounds. This protects a leaked database: a stolen
# hash cannot be used to log in. Each hash takes 19 MB, so only a few may run at once.
_hasher = PasswordHasher(time_cost=2, memory_cost=19_456, parallelism=1)
_hash_slots = BoundedSemaphore(4)


def hash_auth_key(auth_key: str) -> str:
    with _hash_slots:
        return _hasher.hash(auth_key)


_UNKNOWN_USER_HASH = hash_auth_key("no such user")


def verify_hash(stored: str | None, key: str) -> bool:
    # A missing hash costs the same time as a wrong key
    with _hash_slots:
        try:
            _hasher.verify(stored or _UNKNOWN_USER_HASH, key)
        except (Argon2Error, InvalidHashError):
            return False
    return stored is not None


def verify_auth_key(user: database.User | None, auth_key: str) -> bool:
    return verify_hash(user.auth_hash if user else None, auth_key)


def fake_salt(username: str) -> str:
    """Stable salt for unknown users, so the endpoint does not reveal who has an account."""
    key = get_settings().secret_key.encode()
    digest = hmac.new(key, f"fake-salt:{username}".encode(), hashlib.sha256).digest()
    return base64.b64encode(digest[:16]).decode()


def _unauthorized() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )


def create_token(user: database.User, session_start: datetime | None = None) -> Token:
    now = datetime.now(timezone.utc)
    session_start = session_start or now
    settings = get_settings()
    expires = min(now + timedelta(minutes=settings.access_token_expire_minutes), session_start + MAX_SESSION)
    if expires <= now:
        raise _unauthorized()
    payload = {
        "sub": str(user.id),
        "ver": user.token_version,
        "auth_time": int(session_start.timestamp()),
        "iat": now,
        "exp": expires,
    }
    return Token(
        access_token=jwt.encode(payload, settings.secret_key, algorithm=ALGORITHM),
        expires_in=int((expires - now).total_seconds()),
    )


def get_token_payload(credentials: HTTPAuthorizationCredentials = Depends(security)) -> dict:
    try:
        return jwt.decode(
            credentials.credentials,
            get_settings().secret_key,
            algorithms=[ALGORITHM],
            options={"require": ["exp", "sub", "ver", "auth_time"]},
        )
    except jwt.PyJWTError:
        raise _unauthorized() from None


def get_current_user(
    payload: dict = Depends(get_token_payload), db: Session = Depends(database.get_db)
) -> database.User:
    user = db.get(database.User, int(payload["sub"]))
    if user is None or user.token_version != payload["ver"]:
        raise _unauthorized()
    return user


def require_admin(user: database.User = Depends(get_current_user)) -> database.User:
    # Roles are read from the database on every request, so revoking one works immediately.
    if not any(role.name == "admin" for role in user.roles):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Insufficient permissions")
    return user
