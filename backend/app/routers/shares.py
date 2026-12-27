from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, joinedload

from .. import audit, auth, limits, schemas
from ..database import Credential, SharedCredential, User, get_db
from .items import get_for_edit

router = APIRouter(prefix="/shares", tags=["shares"])


def _sent(share: SharedCredential) -> schemas.SentShare:
    return schemas.SentShare(
        id=share.id,
        credential_id=share.credential_id,
        recipient=schemas.PublicKeys.model_validate(share.recipient),
        created_at=share.created_at,
    )


@router.get("", response_model=schemas.Shares)
def list_shares(user: User = Depends(auth.get_current_user), db: Session = Depends(get_db)):
    def load(column, other, *conditions):
        query = select(SharedCredential).where(column == user.id, *conditions).options(joinedload(other))
        return db.scalars(query.order_by(SharedCredential.id)).all()

    sent = load(SharedCredential.owner_user_id, SharedCredential.recipient)
    # A credential in its owner's trash disappears for recipients too, and returns when restored
    received = load(
        SharedCredential.recipient_user_id, SharedCredential.owner,
        SharedCredential.credential.has(Credential.deleted_at.is_(None)),
    )
    return schemas.Shares(
        sent=[_sent(share) for share in sent],
        received=[
            schemas.ReceivedShare(
                id=share.id,
                credential_id=share.credential_id,
                sender=schemas.PublicKeys.model_validate(share.owner),
                encrypted_key=share.encrypted_key,
                data=share.data,
                signature=share.signature,
                created_at=share.created_at,
                updated_at=share.updated_at,
            )
            for share in received
        ],
    )


@router.post("", response_model=schemas.SentShare, status_code=status.HTTP_201_CREATED)
def create_share(
    data: schemas.ShareCreate, user: User = Depends(auth.get_current_user), db: Session = Depends(get_db)
):
    # Locks the credential, so it cannot change between encrypting the copy and saving it
    credential = get_for_edit(db, Credential, data.credential_id, user, data.credential_version)
    if data.recipient_user_id == user.id or db.get(User, data.recipient_user_id) is None:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Unknown recipient")
    if any(share.recipient_user_id == data.recipient_user_id for share in credential.shares):
        raise HTTPException(status.HTTP_409_CONFLICT, "Already shared with this user")
    if len(credential.shares) >= limits.MAX_SHARES_PER_CREDENTIAL:
        raise HTTPException(status.HTTP_409_CONFLICT, "Limit reached: recipients")

    share = SharedCredential(
        owner_user_id=user.id, **data.model_dump(exclude={"credential_version"})
    )
    db.add(share)
    db.flush()
    limits.check_credentials_size(db, user)
    audit.record(db, user.id, "CREDENTIAL_SHARED", "share", share.id)
    db.commit()
    return _sent(share)


@router.delete("/{share_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_share(share_id: int, user: User = Depends(auth.get_current_user), db: Session = Depends(get_db)):
    """The owner stops sharing, or the recipient removes it from their list."""
    share = db.scalar(select(SharedCredential).where(
        SharedCredential.id == share_id,
        or_(SharedCredential.owner_user_id == user.id, SharedCredential.recipient_user_id == user.id),
    ))
    if share is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Not found")
    db.delete(share)
    audit.record(db, user.id, "SHARE_REMOVED", "share", share_id)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
