from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.orm import Session

from .. import auth, crud, database, schemas, throttle

router = APIRouter(prefix="/auth", tags=["authentication"])


@router.get("/salts", response_model=schemas.UserSalts)
def get_user_salts(
    request: Request,
    username: Annotated[str, Query(max_length=64)],
    db: Session = Depends(database.get_db)
):
    """Get user's salts for login process - public endpoint"""
    throttle.hit(db, throttle.SALTS_PER_IP, throttle.client_ip(request))
    user = crud.get_user_by_username(db, username=username)
    if not user:
        return schemas.UserSalts(
            login_salt=auth.fake_salt(username, "login"),
            encryption_salt=auth.fake_salt(username, "encryption")
        )
    return schemas.UserSalts(login_salt=user.login_salt, encryption_salt=user.encryption_salt)


@router.post("/register", response_model=schemas.User)
def register_user(
    request: Request, user: schemas.UserCreate, db: Session = Depends(database.get_db)
):
    throttle.hit(db, throttle.REGISTER_PER_IP, throttle.client_ip(request))
    if crud.get_user_by_username(db, username=user.username):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username already registered"
        )

    db_user = crud.create_user(db=db, user=user)

    crud.create_audit_log(
        db=db,
        user_id=db_user.id,
        action="USER_REGISTERED",
        resource_type="user",
        resource_id=str(db_user.id)
    )

    return db_user


@router.post("/login", response_model=schemas.Token)
def login_user(
    request: Request,
    user_credentials: schemas.UserLogin,
    db: Session = Depends(database.get_db)
):
    ip = throttle.client_ip(request)
    throttle.hit(db, throttle.LOGIN_PER_IP, ip)
    throttle.hit(db, throttle.LOGIN_PER_USER_AND_IP, user_credentials.username, ip)

    user = crud.get_user_by_username(db, user_credentials.username)
    if not auth.authenticate_user(user, user_credentials.login_password_hash):
        # The typed name is not stored, people sometimes type their password there
        crud.create_audit_log(
            db=db,
            user_id=user.id if user else None,
            action="LOGIN_FAILED",
            resource_type="user"
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    throttle.clear(db, throttle.LOGIN_PER_USER_AND_IP, user_credentials.username, ip)
    crud.create_audit_log(
        db=db,
        user_id=user.id,
        action="LOGIN_SUCCESS",
        resource_type="user",
        resource_id=str(user.id)
    )

    return {"access_token": auth.create_access_token(user.username), "token_type": "bearer"}
