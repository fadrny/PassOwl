import re

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import update
from sqlalchemy.orm import Session

from .. import audit, auth, database, schemas, throttle
from ..config import get_settings
from ..database import User
from .auth import find_user

router = APIRouter(prefix="/users", tags=["users"])


def check_avatar_url(user_id: int, url: str) -> None:
    """Accept only the file our own upload endpoint creates for this user."""
    cloud = get_settings().cloudinary_cloud_name
    if not cloud:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Avatars are not configured")
    pattern = (
        rf"https://res\.cloudinary\.com/{re.escape(cloud)}/image/upload/"
        rf"(v\d+/)?passowl/avatars/avatar_{user_id}\.webp"
    )
    if not re.fullmatch(pattern, url):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Invalid avatar URL")


@router.get("/me", response_model=schemas.User)
def get_me(user: User = Depends(auth.get_current_user)):
    return user


@router.put("/me/avatar", response_model=schemas.User)
def update_avatar(
    data: schemas.AvatarUpdate,
    user: User = Depends(auth.get_current_user),
    db: Session = Depends(database.get_db),
):
    check_avatar_url(user.id, data.avatar_url)
    user.avatar_url = data.avatar_url
    audit.record(db, user.id, "AVATAR_UPDATED", "user", user.id)
    db.commit()
    return user


@router.get("/me/contacts", response_model=schemas.Contacts)
def get_contacts(user: User = Depends(auth.get_current_user)):
    return schemas.Contacts(contacts=user.contacts, version=user.contacts_version)


@router.put("/me/contacts", response_model=schemas.Contacts)
def update_contacts(
    data: schemas.ContactsUpdate,
    user: User = Depends(auth.get_current_user),
    db: Session = Depends(database.get_db),
):
    version = db.scalar(
        update(User)
        .where(User.id == user.id, User.contacts_version == data.version)
        .values(contacts=data.contacts, contacts_version=data.version + 1)
        .returning(User.contacts_version)
    )
    if version is None:
        raise HTTPException(status.HTTP_409_CONFLICT, "Changed elsewhere, load it again")
    db.commit()
    return schemas.Contacts(contacts=data.contacts, version=version)


@router.get("/lookup", response_model=schemas.PublicKeys)
def lookup_user(
    username: schemas.LookupUsername,
    user: User = Depends(auth.get_current_user),
    db: Session = Depends(database.get_db),
):
    """Public keys of one user. Exact names only, so nobody can browse the list of users."""
    throttle.hit(db, throttle.SEARCH_PER_USER, user.id)
    found = find_user(db, username)
    if found is None or found.id == user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "User not found")
    return found
