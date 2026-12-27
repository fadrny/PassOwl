from sqlalchemy.orm import Session

from .database import AuditLog


def record(db: Session, user_id: int | None, action: str, resource_type: str | None = None, resource_id=None) -> None:
    """Add a log entry to the current transaction, so it is saved together with the change."""
    db.add(AuditLog(
        user_id=user_id, action=action, resource_type=resource_type,
        resource_id=None if resource_id is None else str(resource_id),
    ))
