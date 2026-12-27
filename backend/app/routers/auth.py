from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import audit, auth, database, schemas, throttle

router = APIRouter(prefix="/auth", tags=["auth"])


def find_user(db: Session, username: str) -> database.User | None:
    return db.scalar(select(database.User).where(database.User.username == username))


@router.get("/kdf", response_model=schemas.KdfParams)
def get_kdf_params(
    request: Request, username: schemas.LookupUsername, db: Session = Depends(database.get_db)
):
    """What the browser needs to derive keys from the master password."""
    throttle.hit(db, throttle.SALTS_PER_IP, throttle.client_ip(request))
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


@router.post("/login", response_model=schemas.Session)
def login(request: Request, data: schemas.UserLogin, db: Session = Depends(database.get_db)):
    ip = throttle.client_ip(request)
    throttle.hit(db, throttle.LOGIN_PER_IP, ip)
    throttle.hit(db, throttle.LOGIN_PER_USER_AND_IP, data.username, ip)

    user = find_user(db, data.username)
    if not auth.verify_auth_key(user, data.auth_key):
        # The typed name is not stored, people sometimes type their password there
        audit.record(db, user.id if user else None, "LOGIN_FAILED", "user")
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    throttle.clear(db, throttle.LOGIN_PER_USER_AND_IP, data.username, ip)
    audit.record(db, user.id, "LOGIN_SUCCESS", "user", user.id)
    db.commit()
    return schemas.Session(**auth.create_token(user).model_dump(), user=user, keys=user)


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
    audit.record(db, user.id, "SESSIONS_REVOKED", "user", user.id)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
