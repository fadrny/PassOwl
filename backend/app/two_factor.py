"""Second login step: codes from an authenticator app, trusted devices and login tickets.

A ticket proves that the first step succeeded. It is random and works only for its own
purpose, so it can never be used as an access token. Only hashes of tickets and device
tokens are stored.
"""
import base64
import hashlib
import hmac
import logging
import secrets
import struct
import time
from datetime import datetime, timedelta, timezone

from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.hashes import SHA256
from cryptography.hazmat.primitives.kdf.hkdf import HKDF
from fastapi import HTTPException, status
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from .config import get_settings
from .database import AuthTicket, TrustedDevice, User

logger = logging.getLogger("uvicorn.error")

LOGIN = "login"
RECOVERY = "recovery"
PASSKEY_ADD = "passkey-add"
PASSKEY_LOGIN = "passkey-login"
TICKET_LIFETIMES = {
    LOGIN: timedelta(minutes=5),
    # Long enough to choose a new master password and write down a new code
    RECOVERY: timedelta(minutes=30),
    PASSKEY_ADD: timedelta(minutes=5),
    PASSKEY_LOGIN: timedelta(minutes=5),
}

TOTP_PERIOD = 30
TOTP_DIGITS = 6
# How many steps a phone's clock may be off
TOTP_DRIFT = 1

DEVICE_SESSION = timedelta(hours=12)
DEVICE_REMEMBERED = timedelta(days=30)
MAX_DEVICES = 20


def _hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


# Codes. The server has to know this secret to check them, so it is stored encrypted: a leaked
# database alone is not enough to generate codes.

def _cipher() -> AESGCM:
    key = HKDF(algorithm=SHA256(), length=32, salt=None, info=b"passowl/totp-secret")
    return AESGCM(key.derive(get_settings().secret_key.encode()))


def encrypt_secret(user: User, secret: str) -> str:
    nonce = secrets.token_bytes(12)
    return base64.b64encode(nonce + _cipher().encrypt(nonce, secret.encode(), str(user.id).encode())).decode()


def _decrypt_secret(user: User) -> str | None:
    raw = base64.b64decode(user.totp_secret)
    try:
        return _cipher().decrypt(raw[:12], raw[12:], str(user.id).encode()).decode()
    except InvalidTag:
        logger.error("A two-factor secret cannot be decrypted, has SECRET_KEY changed?")
        return None


def _code(secret: str, step: int) -> str:
    key = base64.b32decode(secret + "=" * (-len(secret) % 8))
    digest = hmac.new(key, struct.pack(">Q", step), hashlib.sha1).digest()
    offset = digest[-1] & 0xF
    number = int.from_bytes(digest[offset:offset + 4], "big") & 0x7FFFFFFF
    return str(number % 10**TOTP_DIGITS).zfill(TOTP_DIGITS)


def matching_step(secret: str, code: str, last_step: int | None = None) -> int | None:
    """The time step this code belongs to. Steps up to the last used one are refused."""
    now = int(time.time()) // TOTP_PERIOD
    for step in range(now - TOTP_DRIFT, now + TOTP_DRIFT + 1):
        if (last_step is None or step > last_step) and hmac.compare_digest(_code(secret, step), code):
            return step
    return None


def use_code(user: User, code: str) -> bool:
    """Check a code and make sure it never works again. The caller holds a lock on the user."""
    secret = _decrypt_secret(user) if user.totp_secret else None
    step = matching_step(secret, code, user.totp_last_step) if secret else None
    if step is None:
        return False
    user.totp_last_step = step
    return True


# Tickets

def create_ticket(db: Session, purpose: str, user: User | None, data: str | None = None) -> str:
    token = secrets.token_urlsafe(32)
    expires = datetime.now(timezone.utc) + TICKET_LIFETIMES[purpose]
    db.add(AuthTicket(
        token_hash=_hash(token), user_id=user.id if user else None, purpose=purpose, data=data, expires_at=expires,
    ))
    return token


def _invalid_ticket() -> HTTPException:
    return HTTPException(status.HTTP_401_UNAUTHORIZED, "This login has expired, start again")


def ticket_user(db: Session, purpose: str, token: str) -> User:
    """The user behind a valid ticket, locked until the end of the transaction."""
    user = db.scalar(
        select(User)
        .join(AuthTicket, AuthTicket.user_id == User.id)
        .where(
            AuthTicket.token_hash == _hash(token), AuthTicket.purpose == purpose,
            AuthTicket.expires_at > datetime.now(timezone.utc),
        )
        .with_for_update(of=User)
        .execution_options(populate_existing=True)
    )
    if user is None:
        raise _invalid_ticket()
    return user


def consume_ticket(db: Session, purpose: str, token: str) -> AuthTicket:
    """Each ticket works once, even when two requests arrive together."""
    ticket = db.scalar(
        delete(AuthTicket)
        .where(
            AuthTicket.token_hash == _hash(token), AuthTicket.purpose == purpose,
            AuthTicket.expires_at > datetime.now(timezone.utc),
        )
        .returning(AuthTicket)
    )
    if ticket is None:
        raise _invalid_ticket()
    return ticket


# Trusted devices

def trust_device(db: Session, user: User, name: str, remember: bool) -> str:
    """Lets this device skip the second step. It still needs the master password every time."""
    token = secrets.token_urlsafe(32)
    now = datetime.now(timezone.utc)
    kept = (
        select(TrustedDevice.id).where(TrustedDevice.user_id == user.id)
        .order_by(TrustedDevice.last_used_at.desc()).limit(MAX_DEVICES - 1)
    )
    db.execute(delete(TrustedDevice).where(TrustedDevice.user_id == user.id, TrustedDevice.id.not_in(kept)))
    db.add(TrustedDevice(
        user_id=user.id, token_hash=_hash(token), name=name,
        expires_at=now + (DEVICE_REMEMBERED if remember else DEVICE_SESSION),
    ))
    return token


def is_trusted(db: Session, user: User, token: str | None) -> bool:
    if not token:
        return False
    now = datetime.now(timezone.utc)
    device = db.scalar(select(TrustedDevice).where(
        TrustedDevice.token_hash == _hash(token), TrustedDevice.user_id == user.id, TrustedDevice.expires_at > now,
    ))
    if device is None:
        return False
    device.last_used_at = now
    return True


def forget_devices(db: Session, user: User) -> None:
    """Every device needs the second step again, and unfinished logins stop working."""
    db.execute(delete(TrustedDevice).where(TrustedDevice.user_id == user.id))
    db.execute(delete(AuthTicket).where(AuthTicket.user_id == user.id))
