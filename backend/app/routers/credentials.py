from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from .. import audit, auth, limits, schemas
from ..database import Credential, PasswordCategory, User, get_db
from .items import STALE, add_trash, get_for_edit, get_own

router = APIRouter(prefix="/credentials", tags=["credentials"])


def _categories(db: Session, ids: list[UUID], user: User) -> list[PasswordCategory]:
    found = db.scalars(
        select(PasswordCategory).where(PasswordCategory.user_id == user.id, PasswordCategory.id.in_(ids))
    ).all()
    if len(found) != len(set(ids)):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Unknown category")
    return list(found)


def _new(db: Session, data: schemas.CredentialCreate, user: User) -> Credential:
    credential = Credential(id=data.id, user_id=user.id, meta=data.meta, secret=data.secret)
    credential.categories = _categories(db, data.category_ids, user)
    db.add(credential)
    return credential


@router.get("", response_model=list[schemas.Credential])
def list_credentials(user: User = Depends(auth.get_current_user), db: Session = Depends(get_db)):
    return db.scalars(
        select(Credential).where(Credential.user_id == user.id)
        .options(selectinload(Credential.categories))
        .order_by(Credential.created_at, Credential.id)
    ).all()


@router.post("", response_model=schemas.Credential, status_code=status.HTTP_201_CREATED)
def create_credential(
    data: schemas.CredentialCreate, user: User = Depends(auth.get_current_user), db: Session = Depends(get_db)
):
    limits.check_new_items(db, user, Credential)
    credential = _new(db, data, user)
    db.flush()
    limits.check_credentials_size(db, user)
    audit.record(db, user.id, "CREDENTIAL_CREATED", "credential", credential.id)
    db.commit()
    return credential


@router.post("/import", response_model=list[schemas.Credential], status_code=status.HTTP_201_CREATED)
def import_credentials(
    data: schemas.CredentialImport, user: User = Depends(auth.get_current_user), db: Session = Depends(get_db)
):
    """Create a batch, all of it or nothing."""
    limits.check_new_items(db, user, Credential, len(data.items))
    created = [_new(db, item, user) for item in data.items]
    db.flush()
    limits.check_credentials_size(db, user)
    audit.record(db, user.id, "CREDENTIALS_IMPORTED", "credential")
    db.commit()
    return created


@router.put("/{credential_id}", response_model=schemas.Credential)
def update_credential(
    credential_id: UUID,
    data: schemas.CredentialUpdate,
    user: User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    """Replace a credential together with every shared copy, or nothing at all.

    When someone was added or removed in the meantime the update is refused, so a recipient
    can never silently keep an old password.
    """
    credential = get_for_edit(db, Credential, credential_id, user, data.version)
    copies = {copy.recipient_user_id: copy for copy in data.shares}
    current = {share.recipient_user_id: share for share in credential.shares}
    if len(copies) != len(data.shares) or copies.keys() != current.keys():
        raise HTTPException(status.HTTP_409_CONFLICT, STALE)

    credential.meta, credential.secret = data.meta, data.secret
    credential.categories = _categories(db, data.category_ids, user)
    credential.version += 1
    for recipient_id, share in current.items():
        copy = copies[recipient_id]
        share.encrypted_key, share.data, share.signature = copy.encrypted_key, copy.data, copy.signature
    db.flush()
    limits.check_credentials_size(db, user)
    audit.record(db, user.id, "CREDENTIAL_UPDATED", "credential", credential.id)
    db.commit()
    return credential


@router.delete("/{credential_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_credential(
    credential_id: UUID, user: User = Depends(auth.get_current_user), db: Session = Depends(get_db)
):
    db.delete(get_own(db, Credential, credential_id, user))
    audit.record(db, user.id, "CREDENTIAL_DELETED", "credential", credential_id)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


add_trash(router, "credential", Credential, schemas.Credential)
