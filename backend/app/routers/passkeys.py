"""Adding, listing and removing passkeys, and logging in with them."""
from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy import delete
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .. import audit, auth, passkeys, schemas, throttle, two_factor
from ..database import Passkey, User, get_db
from .auth import finish_login, wrong_credentials
from .users import confirm_password

router = APIRouter(tags=["passkeys"])

MAX_PASSKEYS = 20


@router.get("/users/me/passkeys", response_model=list[schemas.Passkey])
def list_passkeys(user: User = Depends(auth.get_current_user)):
    return user.passkeys


@router.post("/users/me/passkeys/options", response_model=schemas.PasskeyOptions)
def start_adding_passkey(
    request: Request,
    data: schemas.PasswordConfirmation,
    user: User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    confirm_password(request, db, user, data.auth_key)
    if len(user.passkeys) >= MAX_PASSKEYS:
        raise HTTPException(status.HTTP_409_CONFLICT, f"At most {MAX_PASSKEYS} passkeys are allowed")
    ticket, options = passkeys.registration_options(db, user)
    db.commit()
    return schemas.PasskeyOptions(ticket=ticket, options=options)


@router.post("/users/me/passkeys", response_model=schemas.Passkey, status_code=status.HTTP_201_CREATED)
def add_passkey(
    data: schemas.PasskeyCreate, user: User = Depends(auth.get_current_user), db: Session = Depends(get_db)
):
    """The password was confirmed when the ticket was issued."""
    ticket = two_factor.consume_ticket(db, two_factor.PASSKEY_ADD, data.ticket)
    if ticket.user_id != user.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "This ticket belongs to somebody else")
    passkey = passkeys.verify_registration(ticket.data, data.credential)
    passkey.user_id, passkey.name, passkey.wrapped_vault_key = user.id, data.name, data.wrapped_vault_key
    db.add(passkey)
    try:
        db.flush()
    except IntegrityError as error:
        raise HTTPException(status.HTTP_409_CONFLICT, "This passkey is already in use") from error
    audit.record(db, user.id, "PASSKEY_ADDED", "passkey", passkey.id)
    db.commit()
    return passkey


@router.delete("/users/me/passkeys/{passkey_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_passkey(passkey_id: int, user: User = Depends(auth.get_current_user), db: Session = Depends(get_db)):
    removed = db.scalar(
        delete(Passkey).where(Passkey.id == passkey_id, Passkey.user_id == user.id).returning(Passkey.id)
    )
    if removed is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Not found")
    audit.record(db, user.id, "PASSKEY_REMOVED", "passkey", passkey_id)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/auth/login/passkey/options", response_model=schemas.PasskeyOptions)
def start_passkey_login(request: Request, data: schemas.PasskeyLoginStart, db: Session = Depends(get_db)):
    """With a login ticket the passkey is the second step after the password, without one it is the whole login."""
    throttle.hit(db, throttle.logins_per_ip("passkey"), throttle.client_ip(request))
    user = two_factor.ticket_user(db, two_factor.LOGIN, data.login_ticket) if data.login_ticket else None
    if user and not user.passkeys:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "This account has no passkey")
    ticket, options = passkeys.login_options(db, user)
    db.commit()
    return schemas.PasskeyOptions(ticket=ticket, options=options)


@router.post("/auth/login/passkey", response_model=schemas.Session)
def login_with_passkey(request: Request, data: schemas.PasskeyLogin, db: Session = Depends(get_db)):
    throttle.hit(db, throttle.logins_per_ip("passkey"), throttle.client_ip(request))
    ticket = two_factor.consume_ticket(db, two_factor.PASSKEY_LOGIN, data.ticket)
    expected_user_id, challenge = ticket.user_id, ticket.data
    # A challenge works once, whatever comes next
    db.commit()

    passkey = passkeys.find(db, data.credential)
    if passkey is None:
        raise wrong_credentials("Unknown passkey")
    user = passkey.user
    second_step = data.login_ticket is not None
    if (expected_user_id is not None) != second_step or (second_step and expected_user_id != user.id):
        raise wrong_credentials("This passkey belongs to a different login")
    if not passkeys.use(passkey, challenge, data.credential):
        audit.record(db, user.id, "LOGIN_FAILED", "user", user.id)
        db.commit()
        raise wrong_credentials("The passkey was not accepted")

    if second_step:
        login_ticket = two_factor.consume_ticket(db, two_factor.LOGIN, data.login_ticket)
        if login_ticket.user_id != user.id:
            raise wrong_credentials("This passkey belongs to a different login")
        device_token = two_factor.trust_device(db, user, data.device_name, data.remember)
        return finish_login(db, user, device_token=device_token)
    if passkey.wrapped_vault_key is None:
        raise HTTPException(status.HTTP_409_CONFLICT, "This passkey cannot open the vault")
    return finish_login(db, user, passkey_vault_key=passkey.wrapped_vault_key)
