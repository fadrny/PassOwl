from fastapi import APIRouter, Depends, Response, status
from sqlalchemy import delete
from sqlalchemy.orm import Session

from .. import audit, auth
from ..database import Credential, SecureNote, User, get_db

router = APIRouter(prefix="/trash", tags=["trash"])


@router.delete("", status_code=status.HTTP_204_NO_CONTENT)
def empty_trash(user: User = Depends(auth.get_current_user), db: Session = Depends(get_db)):
    """Delete everything in the trash for good. Single items go through DELETE on the item."""
    for model in (Credential, SecureNote):
        db.execute(delete(model).where(model.user_id == user.id, model.deleted_at.is_not(None)))
    audit.record(db, user.id, "TRASH_EMPTIED")
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
