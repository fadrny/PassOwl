"""Removes data that is no longer needed. The API runs it at start and once a day."""
from datetime import datetime, timezone

from sqlalchemy import delete, text

from .config import get_settings
from .database import RateLimit, SessionLocal


def clean_up() -> None:
    with SessionLocal() as db:
        db.execute(text("CALL cleanup_audit_logs(:days)"), {"days": get_settings().audit_log_retention_days})
        db.execute(delete(RateLimit).where(RateLimit.expires_at <= datetime.now(timezone.utc)))
        db.commit()
