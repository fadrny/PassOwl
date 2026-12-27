from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import audit, auth, database, schemas, throttle, two_factor

router = APIRouter(prefix="/auth", tags=["auth"])


def set_recovery(user: database.User, data: schemas.NewRecovery) -> None:
    user.recovery_hash = auth.hash_auth_key(data.recovery_key)
    user.recovery_wrapped_vault_key = data.recovery_wrapped_vault_key
    user.recovery_created_at = datetime.now(timezone.utc)


def find_user(db: Session, username: str) -> database.User | None:
    return db.scalar(select(database.User).where(database.User.username == username))


@router.get("/kdf", response_model=schemas.KdfParams)
def get_kdf_params(
    request: Request, username: schemas.LookupUsername, db: Session = Depends(database.get_db)
):
    """What the browser needs to derive keys from the master password."""
    throttle.hit(db, throttle.logins_per_ip("salt"), throttle.client_ip(request))
    user = find_user(db, username)
    if user:
        return schemas.KdfParams(kdf_salt=user.kdf_salt, kdf_iterations=user.kdf_iterations)
    return schemas.KdfParams(kdf_salt=auth.fake_salt(username), kdf_iterations=schemas.MIN_KDF_ITERATIONS)


@router.post("/register", response_model=schemas.User, status_code=status.HTTP_201_CREATED)
def register(request: Request, data: schemas.UserCreate, db: Session = Depends(database.get_db)):
    throttle.hit(db, throttle.registrations_per_ip(), throttle.client_ip(request))
    if find_user(db, data.username):
        raise HTTPException(status.HTTP_409_CONFLICT, "Username already registered")

    user = database.User(**data.model_dump(exclude={"auth_key"}), auth_hash=auth.hash_auth_key(data.auth_key))
    user.roles = [db.scalars(select(database.Role).where(database.Role.name == "user")).one()]
    db.add(user)
    db.flush()
    audit.record(db, user.id, "USER_REGISTERED", "user", user.id)
    db.commit()
    return user


def wrong_credentials(detail: str) -> HTTPException:
    return HTTPException(status.HTTP_401_UNAUTHORIZED, detail, headers={"WWW-Authenticate": "Bearer"})


def finish_login(db: Session, user: database.User, **secrets: str) -> schemas.Session:
    """The only place that ends a login and hands out the wrapped keys."""
    audit.record(db, user.id, "LOGIN_SUCCESS", "user", user.id)
    db.commit()
    return schemas.Session(**auth.create_token(user).model_dump(), user=user, keys=user, **secrets)


@router.post("/login", response_model=schemas.Session | schemas.SecondStep)
def login(request: Request, data: schemas.UserLogin, db: Session = Depends(database.get_db)):
    """With two-factor login on, a new device gets only a ticket for the second step."""
    ip = throttle.client_ip(request)
    throttle.hit(db, throttle.logins_per_ip("password"), ip)
    throttle.hit(db, throttle.LOGIN_PER_USER_AND_IP, data.username, ip)

    user = find_user(db, data.username)
    if not auth.verify_auth_key(user, data.auth_key):
        # The typed name is not stored, people sometimes type their password there
        audit.record(db, user.id if user else None, "LOGIN_FAILED", "user")
        db.commit()
        raise wrong_credentials("Incorrect username or password")

    throttle.clear(db, throttle.LOGIN_PER_USER_AND_IP, data.username, ip)
    if user.two_factor and not two_factor.is_trusted(db, user, data.device_token):
        ticket = two_factor.create_ticket(db, two_factor.LOGIN, user)
        audit.record(db, user.id, "SECOND_STEP_REQUIRED", "user", user.id)
        db.commit()
        return schemas.SecondStep(ticket=ticket, has_passkey=bool(user.passkeys))
    return finish_login(db, user)


def _second_step_failed(db: Session, user: database.User) -> HTTPException:
    audit.record(db, user.id, "SECOND_STEP_FAILED", "user", user.id)
    db.commit()
    # Not 401, the ticket is still valid and another attempt may follow
    return HTTPException(status.HTTP_403_FORBIDDEN, "Incorrect code")


@router.post("/login/code", response_model=schemas.Session)
def login_with_code(data: schemas.CodeLogin, db: Session = Depends(database.get_db)):
    """Second step with a code from an authenticator app."""
    user_id = two_factor.ticket_user(db, two_factor.LOGIN, data.ticket).id
    throttle.hit(db, throttle.SECOND_STEP_PER_USER, user_id)
    # Counting the attempt ended the transaction and the lock with it
    user = two_factor.ticket_user(db, two_factor.LOGIN, data.ticket)
    if not two_factor.use_code(user, data.code):
        raise _second_step_failed(db, user)
    two_factor.consume_ticket(db, two_factor.LOGIN, data.ticket)
    device_token = two_factor.trust_device(db, user, data.device_name, data.remember)
    session = finish_login(db, user, device_token=device_token)
    throttle.clear(db, throttle.SECOND_STEP_PER_USER, user.id)
    return session


@router.post("/login/recovery", response_model=schemas.Session)
def login_with_recovery_code(data: schemas.RecoveryLogin, db: Session = Depends(database.get_db)):
    """Lost phone: turns two-factor login off. The recovery code stops working and needs replacing."""
    user_id = two_factor.ticket_user(db, two_factor.LOGIN, data.ticket).id
    throttle.hit(db, throttle.SECOND_STEP_PER_USER, user_id)
    user = two_factor.ticket_user(db, two_factor.LOGIN, data.ticket)
    if not auth.verify_hash(user.recovery_hash, data.recovery_key):
        raise _second_step_failed(db, user)
    two_factor.consume_ticket(db, two_factor.LOGIN, data.ticket)
    user.totp_secret = user.totp_last_step = None
    user.recovery_hash = user.recovery_wrapped_vault_key = user.recovery_created_at = None
    two_factor.forget_devices(db, user)
    audit.record(db, user.id, "RECOVERY_CODE_USED", "user", user.id)
    return finish_login(db, user)


@router.post("/recovery", response_model=schemas.RecoveryStarted)
def start_recovery(request: Request, data: schemas.RecoveryStart, db: Session = Depends(database.get_db)):
    """Forgotten master password: the right code returns the vault key it opens."""
    ip = throttle.client_ip(request)
    throttle.hit(db, throttle.logins_per_ip("password"), ip)
    throttle.hit(db, throttle.RECOVERY_PER_USER_AND_IP, data.username, ip)
    user = find_user(db, data.username)
    if not auth.verify_hash(user.recovery_hash if user else None, data.recovery_key):
        audit.record(db, user.id if user else None, "RECOVERY_FAILED", "user")
        db.commit()
        # The same answer for an unknown user, no code set and a wrong code
        raise wrong_credentials("Incorrect username or recovery code")
    ticket = two_factor.create_ticket(db, two_factor.RECOVERY, user)
    audit.record(db, user.id, "RECOVERY_STARTED", "user", user.id)
    db.commit()
    return schemas.RecoveryStarted(ticket=ticket, recovery_wrapped_vault_key=user.recovery_wrapped_vault_key)


@router.post("/recovery/finish", response_model=schemas.Session)
def finish_recovery(data: schemas.RecoveryFinish, db: Session = Depends(database.get_db)):
    """New master password and new recovery code. Two-factor login turns off, all sessions end."""
    user = two_factor.ticket_user(db, two_factor.RECOVERY, data.ticket)
    two_factor.consume_ticket(db, two_factor.RECOVERY, data.ticket)
    user.auth_hash = auth.hash_auth_key(data.auth_key)
    user.kdf_salt, user.kdf_iterations = data.kdf_salt, data.kdf_iterations
    user.wrapped_vault_key = data.wrapped_vault_key
    user.token_version += 1
    user.totp_secret = user.totp_last_step = None
    set_recovery(user, data)
    two_factor.forget_devices(db, user)
    audit.record(db, user.id, "RECOVERY_COMPLETED", "user", user.id)
    return finish_login(db, user)


@router.post("/renew", response_model=schemas.Token)
def renew(
    payload: dict = Depends(auth.get_token_payload),
    user: database.User = Depends(auth.get_current_user),
):
    """A fresh token for an active user, within the maximum session length."""
    return auth.create_token(user, datetime.fromtimestamp(payload["auth_time"], timezone.utc))


@router.post("/logout-everywhere", status_code=status.HTTP_204_NO_CONTENT)
def logout_everywhere(
    user: database.User = Depends(auth.get_current_user), db: Session = Depends(database.get_db)
):
    user.token_version = database.User.token_version + 1
    two_factor.forget_devices(db, user)
    audit.record(db, user.id, "SESSIONS_REVOKED", "user", user.id)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
