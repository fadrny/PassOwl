"""Per-user storage limits, so one account cannot fill the database."""
from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .database import Credential, PasswordCategory, SecureNote, SharedCredential, User

MAX_ITEMS = {Credential: 5000, SecureNote: 2000, PasswordCategory: 200}
MAX_NOTES_BYTES = 20 * 1024 * 1024
# Including the copies this user shares with others
MAX_CREDENTIALS_BYTES = 20 * 1024 * 1024
MAX_SHARES_PER_CREDENTIAL = 50


def _full(what: str) -> HTTPException:
    return HTTPException(status.HTTP_409_CONFLICT, f"Limit reached: {what}")


def check_new_items(db: Session, user: User, model, new: int = 1) -> None:
    # Locking the user makes parallel requests of one user count one after another
    db.execute(select(User.id).where(User.id == user.id).with_for_update())
    count = db.scalar(select(func.count()).select_from(model).where(model.user_id == user.id))
    if count + new > MAX_ITEMS[model]:
        raise _full(f"{MAX_ITEMS[model]} items")


def _size(db: Session, owner, user: User, *columns) -> int:
    size = sum(func.octet_length(column) for column in columns)
    return db.scalar(select(func.coalesce(func.sum(size), 0)).where(owner == user.id))


def check_notes_size(db: Session, user: User) -> None:
    """Call after flushing the change, before the commit."""
    if _size(db, SecureNote.user_id, user, SecureNote.data) > MAX_NOTES_BYTES:
        raise _full("storage for notes")


def check_credentials_size(db: Session, user: User) -> None:
    """Call after flushing the change, before the commit."""
    own = _size(db, Credential.user_id, user, Credential.meta, Credential.secret)
    shared = _size(db, SharedCredential.owner_user_id, user, SharedCredential.data)
    if own + shared > MAX_CREDENTIALS_BYTES:
        raise _full("storage for passwords")
