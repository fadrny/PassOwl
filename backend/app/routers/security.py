"""How the account is protected: recovery code, two-factor login, trusted devices, activity."""
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from .. import audit, auth, schemas, two_factor
from ..database import AuditLog, TrustedDevice, User, get_db
from .auth import set_recovery
from .users import confirm_password

router = APIRouter(prefix="/users/me", tags=["security"])

ACTIVITY_LENGTH = 50
# What the owner should notice. Everyday work with records would only hide it.
ACTIVITY = (
    "USER_REGISTERED", "LOGIN_SUCCESS", "LOGIN_FAILED", "SESSIONS_REVOKED", "PASSWORD_CHANGED",
    "PASSWORD_CONFIRMATION_FAILED", "SECOND_STEP_REQUIRED", "SECOND_STEP_FAILED", "TWO_FACTOR_ENABLED",
    "TWO_FACTOR_DISABLED", "DEVICE_REMOVED",
    "PASSKEY_ADDED", "PASSKEY_REMOVED", "RECOVERY_CODE_CREATED", "RECOVERY_FAILED", "RECOVERY_STARTED",
    "RECOVERY_COMPLETED", "RECOVERY_CODE_USED", "ADMIN_GRANTED", "ADMIN_REVOKED",
)


@router.post("/confirm", response_model=schemas.WrappedVaultKey)
def confirm(
    request: Request,
    data: schemas.PasswordConfirmation,
    user: User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    """Check the master password again and return the vault key it opens."""
    confirm_password(request, db, user, data.auth_key)
    return user


@router.put("/recovery", response_model=schemas.Account)
def set_recovery_code(
    request: Request,
    data: schemas.RecoveryCode,
    user: User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    """Replaces the previous code. The server learns neither the code nor the vault key."""
    confirm_password(request, db, user, data.auth_key)
    set_recovery(user, data)
    audit.record(db, user.id, "RECOVERY_CODE_CREATED", "user", user.id)
    db.commit()
    return user


@router.put("/two-factor", response_model=schemas.Account)
def enable_two_factor(
    request: Request,
    data: schemas.TwoFactorSetup,
    user: User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    confirm_password(request, db, user, data.auth_key)
    if user.recovery_hash is None:
        # Otherwise a lost phone would mean a lost vault
        raise HTTPException(status.HTTP_409_CONFLICT, "Create a recovery code first")
    step = two_factor.matching_step(data.secret, data.code)
    if step is None:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Incorrect code")
    user.totp_secret = two_factor.encrypt_secret(user, data.secret)
    user.totp_last_step = step
    two_factor.forget_devices(db, user)
    audit.record(db, user.id, "TWO_FACTOR_ENABLED", "user", user.id)
    db.commit()
    return user


@router.post("/two-factor/disable", response_model=schemas.Account)
def disable_two_factor(
    request: Request,
    data: schemas.PasswordConfirmation,
    user: User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    confirm_password(request, db, user, data.auth_key)
    user.totp_secret = user.totp_last_step = None
    two_factor.forget_devices(db, user)
    audit.record(db, user.id, "TWO_FACTOR_DISABLED", "user", user.id)
    db.commit()
    return user


@router.get("/devices", response_model=list[schemas.TrustedDevice])
def list_devices(user: User = Depends(auth.get_current_user), db: Session = Depends(get_db)):
    """Devices that skip the second login step."""
    return db.scalars(
        select(TrustedDevice)
        .where(TrustedDevice.user_id == user.id, TrustedDevice.expires_at > datetime.now(timezone.utc))
        .order_by(TrustedDevice.last_used_at.desc())
    ).all()


@router.delete("/devices/{device_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_device(device_id: int, user: User = Depends(auth.get_current_user), db: Session = Depends(get_db)):
    removed = db.scalar(
        delete(TrustedDevice).where(TrustedDevice.id == device_id, TrustedDevice.user_id == user.id)
        .returning(TrustedDevice.id)
    )
    if removed is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Not found")
    audit.record(db, user.id, "DEVICE_REMOVED", "device", device_id)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/activity", response_model=list[schemas.Activity])
def list_activity(user: User = Depends(auth.get_current_user), db: Session = Depends(get_db)):
    return db.scalars(
        select(AuditLog).where(AuditLog.user_id == user.id, AuditLog.action.in_(ACTIVITY))
        .order_by(AuditLog.id.desc()).limit(ACTIVITY_LENGTH)
    ).all()
