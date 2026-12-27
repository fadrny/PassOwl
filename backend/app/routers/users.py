import re

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from .. import auth, crud, database, schemas
from ..config import get_settings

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


@router.get("/me", response_model=schemas.CurrentUser)
def get_current_user_info(current_user: database.User = Depends(auth.get_current_user)):
    return current_user


@router.put("/me/avatar", response_model=schemas.User)
def update_user_avatar(
    user_update: schemas.UserUpdate,
    current_user: database.User = Depends(auth.get_current_user),
    db: Session = Depends(database.get_db)
):
    check_avatar_url(current_user.id, user_update.avatar_url)

    updated_user = crud.update_user_avatar(db, current_user.id, user_update.avatar_url)

    # Log avatar update
    crud.create_audit_log(
        db=db,
        user_id=current_user.id,
        action="AVATAR_UPDATED",
        resource_type="user",
        resource_id=str(current_user.id)
    )

    return updated_user


@router.get("/me/stats", response_model=schemas.UserStats)
def get_current_user_stats(
    db: Session = Depends(database.get_db),
    current_user: database.User = Depends(auth.get_current_user)
):
    """Získá statistiky pro aktuálního uživatele"""
    # Get count of user's own credentials
    credentials = crud.get_credentials(db, current_user.id)
    own_credentials_count = credentials["total"]

    # Get count of credentials shared with the user
    shared_credentials = crud.get_shared_credentials_received(db, current_user.id)
    shared_credentials_count = shared_credentials["total"]

    # Get count of secure notes
    secure_notes = crud.get_secure_notes(db, current_user.id)
    secure_notes_count = secure_notes["total"]

    # Get count of categories
    categories = crud.get_categories(db, current_user.id)
    categories_count = len(categories)

    return schemas.UserStats(
        own_credentials_count=own_credentials_count,
        shared_credentials_count=shared_credentials_count,
        secure_notes_count=secure_notes_count,
        categories_count=categories_count
    )
