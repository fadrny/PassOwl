"""Notes and categories: one encrypted blob with a version."""
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Body, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import audit, auth, limits, schemas
from ..database import PasswordCategory, SecureNote, User, get_db

STALE = "Changed elsewhere, load it again"


def get_own(db: Session, model, item_id: UUID, user: User):
    """Load an item for a change. Other users' items look the same as missing ones."""
    item = db.scalar(select(model).where(model.id == item_id, model.user_id == user.id).with_for_update())
    if item is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Not found")
    return item


def item_router(prefix: str, name: str, model, create_schema, update_schema) -> APIRouter:
    router = APIRouter(prefix=prefix, tags=[prefix.strip("/")])
    action = name.upper()

    @router.get("", response_model=list[schemas.Item], name=f"list_{prefix.strip('/')}")
    def list_items(user: User = Depends(auth.get_current_user), db: Session = Depends(get_db)):
        return db.scalars(select(model).where(model.user_id == user.id).order_by(model.created_at, model.id)).all()

    @router.post("", response_model=schemas.Item, status_code=status.HTTP_201_CREATED, name=f"create_{name}")
    def create_item(
        data: Annotated[create_schema, Body()],
        user: User = Depends(auth.get_current_user),
        db: Session = Depends(get_db),
    ):
        limits.check_new_items(db, user, model)
        item = model(id=data.id, user_id=user.id, data=data.data)
        db.add(item)
        db.flush()
        if model is SecureNote:
            limits.check_notes_size(db, user)
        audit.record(db, user.id, f"{action}_CREATED", name, item.id)
        db.commit()
        return item

    @router.put("/{item_id}", response_model=schemas.Item, name=f"update_{name}")
    def update_item(
        item_id: UUID,
        data: Annotated[update_schema, Body()],
        user: User = Depends(auth.get_current_user),
        db: Session = Depends(get_db),
    ):
        item = get_own(db, model, item_id, user)
        if item.version != data.version:
            raise HTTPException(status.HTTP_409_CONFLICT, STALE)
        item.data = data.data
        item.version += 1
        db.flush()
        if model is SecureNote:
            limits.check_notes_size(db, user)
        audit.record(db, user.id, f"{action}_UPDATED", name, item.id)
        db.commit()
        return item

    @router.delete("/{item_id}", status_code=status.HTTP_204_NO_CONTENT, name=f"delete_{name}")
    def delete_item(item_id: UUID, user: User = Depends(auth.get_current_user), db: Session = Depends(get_db)):
        db.delete(get_own(db, model, item_id, user))
        audit.record(db, user.id, f"{action}_DELETED", name, item_id)
        db.commit()
        return Response(status_code=status.HTTP_204_NO_CONTENT)

    return router


notes = item_router("/notes", "note", SecureNote, schemas.NoteCreate, schemas.NoteUpdate)
categories = item_router("/categories", "category", PasswordCategory, schemas.CategoryCreate, schemas.CategoryUpdate)
