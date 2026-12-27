import base64
import hashlib
import hmac
from datetime import datetime, timedelta, timezone

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from . import crud, database
from .config import get_settings

# Fixed on purpose: the algorithm must never come from configuration or from the token.
ALGORITHM = "HS256"

security = HTTPBearer()


def _unauthorized() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )


def create_access_token(username: str) -> str:
    now = datetime.now(timezone.utc)
    settings = get_settings()
    payload = {
        "sub": username,
        "iat": now,
        "exp": now + timedelta(minutes=settings.access_token_expire_minutes),
    }
    return jwt.encode(payload, settings.secret_key, algorithm=ALGORITHM)


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(database.get_db),
) -> database.User:
    try:
        payload = jwt.decode(
            credentials.credentials,
            get_settings().secret_key,
            algorithms=[ALGORITHM],
            options={"require": ["exp", "sub"]},
        )
    except jwt.PyJWTError:
        raise _unauthorized() from None
    user = crud.get_user_by_username(db, username=payload["sub"])
    if user is None:
        raise _unauthorized()
    return user


def authenticate_user(user: database.User | None, login_password_hash: str) -> bool:
    expected = user.login_password_hash if user else ""
    matches = hmac.compare_digest(expected.encode(), login_password_hash.encode())
    return user is not None and matches


def fake_salt(username: str, purpose: str) -> str:
    """Stable salt for unknown users, so the endpoint does not reveal who has an account."""
    key = get_settings().secret_key.encode()
    digest = hmac.new(key, f"fake-salt:{purpose}:{username}".encode(), hashlib.sha256).digest()
    return base64.b64encode(digest).decode()


def require_admin(user: database.User = Depends(get_current_user)) -> database.User:
    # Roles are read from the database on every request, so revoking one works immediately.
    if not any(role.name == "admin" for role in user.roles):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Insufficient permissions"
        )
    return user
