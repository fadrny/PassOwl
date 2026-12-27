from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload, selectinload

from .. import audit, auth, schemas
from ..database import AuditLog, User, get_db

router = APIRouter(prefix="/admin", tags=["admin"])

PageSize = Annotated[int, Query(ge=1, le=200)]


@router.get("/users", response_model=list[schemas.User])
def list_users(
    after_id: int = 0, limit: PageSize = 100,
    db: Session = Depends(get_db), admin: User = Depends(auth.require_admin),
):
    users = db.scalars(
        select(User).where(User.id > after_id).options(selectinload(User.roles)).order_by(User.id).limit(limit)
    ).all()
    audit.record(db, admin.id, "ADMIN_VIEW_USERS", "user")
    db.commit()
    return users


@router.get("/audit-logs", response_model=list[schemas.AuditLog])
def list_audit_logs(
    before_id: int | None = None, limit: PageSize = 100, user_id: int | None = None,
    db: Session = Depends(get_db), admin: User = Depends(auth.require_admin),
):
    """Newest first. Pages by ID, because opening this page adds rows itself."""
    query = select(AuditLog).options(joinedload(AuditLog.user)).order_by(AuditLog.id.desc()).limit(limit)
    if before_id is not None:
        query = query.where(AuditLog.id < before_id)
    if user_id is not None:
        query = query.where(AuditLog.user_id == user_id)
    logs = db.scalars(query).all()
    if before_id is None:
        audit.record(db, admin.id, "ADMIN_VIEW_AUDIT_LOGS", "audit_log")
        db.commit()
    return logs
