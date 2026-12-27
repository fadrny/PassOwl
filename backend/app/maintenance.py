"""Removes data that is no longer needed. The API runs it at start and once a day."""
from datetime import datetime, timedelta, timezone

from sqlalchemy import delete, text

from .config import get_settings
from .database import AuthTicket, Credential, RateLimit, SecureNote, SessionLocal, TrustedDevice

# The app tells users the same number
TRASH_DAYS = 30


def clean_up() -> None:
    now = datetime.now(timezone.utc)
    with SessionLocal() as db:
        db.execute(text("CALL cleanup_audit_logs(:days)"), {"days": get_settings().audit_log_retention_days})
        for model in (RateLimit, AuthTicket, TrustedDevice):
            db.execute(delete(model).where(model.expires_at <= now))
        for model in (Credential, SecureNote):
            db.execute(delete(model).where(model.deleted_at <= now - timedelta(days=TRASH_DAYS)))
        db.commit()
