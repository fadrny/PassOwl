"""Rate limiting with counters in PostgreSQL, so restarts and extra workers share them.

Limits never lock an account: buckets contain the client's address, so an attacker can only slow
down themselves. The one exception is the second login step. Six digits need a limit that more
addresses cannot stretch, and only someone who knows the master password can reach it.
"""
import hashlib
import hmac
import ipaddress
import random
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException, Request, status
from sqlalchemy import case, delete
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from .config import get_settings
from .database import RateLimit


@dataclass(frozen=True)
class Limit:
    name: str
    max_hits: int
    window: timedelta


QUARTER_HOUR = timedelta(minutes=15)
LOGIN_PER_USER_AND_IP = Limit("login-user-ip", 10, QUARTER_HOUR)
RECOVERY_PER_USER_AND_IP = Limit("recovery-user-ip", 10, QUARTER_HOUR)
SECOND_STEP_PER_USER = Limit("second-step-user", 10, QUARTER_HOUR)
SEARCH_PER_USER = Limit("search-user", 60, QUARTER_HOUR)


def registrations_per_ip() -> Limit:
    return Limit("register-ip", get_settings().registrations_per_hour, timedelta(hours=1))


def logins_per_ip(step: str) -> Limit:
    """Counted separately for each step of a login: salt, password, passkey."""
    return Limit(f"{step}-ip", get_settings().logins_per_quarter_hour, QUARTER_HOUR)


def client_ip(request: Request) -> str:
    header = get_settings().client_ip_header
    raw = request.headers.get(header) if header else None
    raw = raw or (request.client.host if request.client else "unknown")
    try:
        address = ipaddress.ip_address(raw.strip())
    except ValueError:
        return "unknown"
    if address.version == 6:
        # One IPv6 customer usually owns a whole /64.
        return str(ipaddress.ip_network(f"{address}/64", strict=False))
    return str(address)


def _bucket(limit: Limit, parts: tuple) -> str:
    # Hashed, so the table holds neither addresses nor whatever was typed as a username.
    message = "\x00".join([limit.name, *map(str, parts)]).encode()
    return hmac.new(get_settings().secret_key.encode(), message, hashlib.sha256).hexdigest()


def hit(db: Session, limit: Limit, *parts) -> None:
    """Count one attempt and raise 429 when the bucket is over its limit."""
    now = datetime.now(timezone.utc)
    expired = RateLimit.expires_at <= now
    statement = (
        insert(RateLimit)
        .values(bucket=_bucket(limit, parts), hits=1, expires_at=now + limit.window)
        .on_conflict_do_update(
            index_elements=[RateLimit.bucket],
            set_={
                "hits": case((expired, 1), else_=RateLimit.hits + 1),
                "expires_at": case((expired, now + limit.window), else_=RateLimit.expires_at),
            },
        )
        .returning(RateLimit.hits, RateLimit.expires_at)
    )
    hits, expires_at = db.execute(statement).one()
    if random.random() < 0.01:  # noqa: S311 - only spreads out the cleanup
        db.execute(delete(RateLimit).where(RateLimit.expires_at <= now))
    db.commit()
    if hits > limit.max_hits:
        retry_after = max(1, int((expires_at - now).total_seconds()))
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many attempts, try again later",
            headers={"Retry-After": str(retry_after)},
        )


def clear(db: Session, limit: Limit, *parts) -> None:
    db.execute(delete(RateLimit).where(RateLimit.bucket == _bucket(limit, parts)))
    db.commit()
