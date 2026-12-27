import json
from typing import Optional

from sqlalchemy import and_, or_
from sqlalchemy.orm import Session

from . import database, schemas


# User CRUD
def get_user(db: Session, user_id: int):
    return db.query(database.User).filter(database.User.id == user_id).first()


def get_user_by_username(db: Session, username: str):
    return db.query(database.User).filter(database.User.username == username).first()


def get_users(db: Session, skip: int = 0, limit: int = 100):
    return db.query(database.User).order_by(database.User.id).offset(skip).limit(limit).all()


def create_user(db: Session, user: schemas.UserCreate):
    # Create user role if it doesn't exist
    user_role = db.query(database.Role).filter(database.Role.name == "user").first()
    if not user_role:
        user_role = database.Role(name="user")
        db.add(user_role)
        db.commit()
        db.refresh(user_role)

    db_user = database.User(
        username=user.username,
        login_password_hash=user.login_password_hash,
        login_salt=user.login_salt,
        encryption_salt=user.encryption_salt,
        encrypted_private_key = user.encrypted_private_key,
        public_key=user.public_key
    )
    db_user.roles.append(user_role)
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return db_user


def update_user_avatar(db: Session, user_id: int, avatar_url: str):
    db_user = db.query(database.User).filter(database.User.id == user_id).first()
    if db_user:
        db_user.avatar_url = avatar_url
        db.commit()
        db.refresh(db_user)
    return db_user


# Role CRUD
def get_role_by_name(db: Session, role_name: str):
    return db.query(database.Role).filter(database.Role.name == role_name).first()


def create_role(db: Session, role_name: str):
    db_role = database.Role(name=role_name)
    db.add(db_role)
    db.commit()
    db.refresh(db_role)
    return db_role


# Credential CRUD
def get_credentials(db: Session, user_id: int, skip: int = 0, limit: int = 100,
                    sort_by: str = None, sort_direction: str = None, filter_category: Optional[int] = None):
    query = db.query(database.Credential).filter(
        database.Credential.user_id == user_id
    )

    # Filter by category if specified
    if filter_category is not None:
        query = query.join(database.Credential.categories).filter(
            database.PasswordCategory.id == filter_category
        )

    # Apply sorting if specified
    if sort_by == "created_at":
        if sort_direction == "asc":
            query = query.order_by(database.Credential.updated_at.asc())
        else:
            # Default to descending for date to maintain backward compatibility
            query = query.order_by(database.Credential.updated_at.desc())
    elif sort_by == "title":
        if sort_direction == "desc":
            query = query.order_by(database.Credential.title.desc())
        else:
            # Default to ascending for name to maintain backward compatibility
            query = query.order_by(database.Credential.title.asc())

    # The id breaks ties, otherwise pages could skip or repeat rows
    query = query.order_by(database.Credential.id)

    # Get total count
    total = query.count()

    # Get paginated items
    items = query.offset(skip).limit(limit).all()

    return {"items": items, "total": total}


def get_credential(db: Session, credential_id: int, user_id: int):
    return db.query(database.Credential).filter(
        and_(database.Credential.id == credential_id, database.Credential.user_id == user_id)
    ).first()


def create_credential(db: Session, credential: schemas.CredentialCreate, user_id: int):
    db_credential = database.Credential(
        user_id=user_id,
        title=credential.title,
        url=credential.url,
        username=credential.username,
        encrypted_data=credential.encrypted_data,
        encryption_iv=credential.encryption_iv
    )

    # Add categories if provided
    if credential.category_ids:
        categories = db.query(database.PasswordCategory).filter(
            and_(
                database.PasswordCategory.id.in_(credential.category_ids),
                database.PasswordCategory.user_id == user_id
            )
        ).all()
        db_credential.categories.extend(categories)

    db.add(db_credential)
    db.commit()
    db.refresh(db_credential)
    return db_credential


def update_credential(db: Session, credential_id: int, user_id: int, credential: schemas.CredentialUpdate):
    db_credential = db.query(database.Credential).filter(
        and_(database.Credential.id == credential_id, database.Credential.user_id == user_id)
    ).first()

    if db_credential:
        if credential.title is not None:
            db_credential.title = credential.title
        if credential.url is not None:
            db_credential.url = credential.url
        if credential.username is not None:
            db_credential.username = credential.username
        if credential.encrypted_data is not None:
            db_credential.encrypted_data = credential.encrypted_data
        if credential.encryption_iv is not None:
            db_credential.encryption_iv = credential.encryption_iv

        # Update categories if provided
        if credential.category_ids is not None:
            categories = db.query(database.PasswordCategory).filter(
                and_(
                    database.PasswordCategory.id.in_(credential.category_ids),
                    database.PasswordCategory.user_id == user_id
                )
            ).all()
            db_credential.categories.clear()
            db_credential.categories.extend(categories)

        db.commit()
        db.refresh(db_credential)

    return db_credential


def delete_credential(db: Session, credential_id: int, user_id: int):
    db_credential = db.query(database.Credential).filter(
        and_(database.Credential.id == credential_id, database.Credential.user_id == user_id)
    ).first()

    if db_credential:
        # First delete all shared instances of this credential
        db.query(database.SharedCredential).filter(
            and_(database.SharedCredential.credential_id == credential_id,
                 database.SharedCredential.owner_user_id == user_id)
        ).delete()

        # Then delete the credential itself
        db.delete(db_credential)
        db.commit()
        return True
    return False


# SecureNote CRUD
def get_secure_notes(db: Session, user_id: int, skip: int = 0, limit: int = 100):
    query = db.query(database.SecureNote).filter(
        database.SecureNote.user_id == user_id
    ).order_by(database.SecureNote.updated_at.desc(), database.SecureNote.id)

    # Get total count
    total = query.count()

    # Get paginated items
    items = query.offset(skip).limit(limit).all()

    return {"items": items, "total": total}


def get_secure_note(db: Session, note_id: int, user_id: int):
    return db.query(database.SecureNote).filter(
        and_(database.SecureNote.id == note_id, database.SecureNote.user_id == user_id)
    ).first()


def create_secure_note(db: Session, note: schemas.SecureNoteCreate, user_id: int):
    db_note = database.SecureNote(
        user_id=user_id,
        encrypted_title=note.encrypted_title,
        encrypted_content=note.encrypted_content,
        encryption_iv=note.encryption_iv
    )
    db.add(db_note)
    db.commit()
    db.refresh(db_note)
    return db_note


def update_secure_note(db: Session, note_id: int, user_id: int, note: schemas.SecureNoteUpdate):
    db_note = db.query(database.SecureNote).filter(
        and_(database.SecureNote.id == note_id, database.SecureNote.user_id == user_id)
    ).first()

    if db_note:
        if note.encrypted_title is not None:
            db_note.encrypted_title = note.encrypted_title
        if note.encrypted_content is not None:
            db_note.encrypted_content = note.encrypted_content
        if note.encryption_iv is not None:
            db_note.encryption_iv = note.encryption_iv

        db.commit()
        db.refresh(db_note)

    return db_note


def delete_secure_note(db: Session, note_id: int, user_id: int):
    db_note = db.query(database.SecureNote).filter(
        and_(database.SecureNote.id == note_id, database.SecureNote.user_id == user_id)
    ).first()

    if db_note:
        db.delete(db_note)
        db.commit()
        return True
    return False


# PasswordCategory CRUD
def get_categories(db: Session, user_id: int):
    return db.query(database.PasswordCategory).filter(
        database.PasswordCategory.user_id == user_id
    ).order_by(database.PasswordCategory.name, database.PasswordCategory.id).all()


def get_category(db: Session, category_id: int, user_id: int):
    return db.query(database.PasswordCategory).filter(
        and_(database.PasswordCategory.id == category_id, database.PasswordCategory.user_id == user_id)
    ).first()


def create_category(db: Session, category: schemas.PasswordCategoryCreate, user_id: int):
    db_category = database.PasswordCategory(
        user_id=user_id,
        name=category.name,
        color_hex=category.color_hex
    )
    db.add(db_category)
    db.commit()
    db.refresh(db_category)
    return db_category


def update_category(db: Session, category_id: int, user_id: int, category: schemas.PasswordCategoryUpdate):
    db_category = db.query(database.PasswordCategory).filter(
        and_(database.PasswordCategory.id == category_id, database.PasswordCategory.user_id == user_id)
    ).first()

    if db_category:
        if category.name is not None:
            db_category.name = category.name
        if category.color_hex is not None:
            db_category.color_hex = category.color_hex

        db.commit()
        db.refresh(db_category)

    return db_category


def delete_category(db: Session, category_id: int, user_id: int):
    db_category = db.query(database.PasswordCategory).filter(
        and_(database.PasswordCategory.id == category_id, database.PasswordCategory.user_id == user_id)
    ).first()

    if db_category:
        db.delete(db_category)
        db.commit()
        return True
    return False


# AuditLog CRUD
def create_audit_log(db: Session, user_id: Optional[int], action: str, resource_type: Optional[str] = None,
                    resource_id: Optional[str] = None, details: Optional[dict] = None):
    details_json = json.dumps(details) if details else None

    db_log = database.AuditLog(
        user_id=user_id,
        action=action,
        resource_type=resource_type,
        resource_id=resource_id,
        details=details_json
    )
    db.add(db_log)
    db.commit()
    db.refresh(db_log)
    return db_log


def get_audit_logs(db: Session, skip: int = 0, limit: int = 100, user_id: Optional[int] = None):
    query = db.query(database.AuditLog).outerjoin(
        database.User, database.AuditLog.user_id == database.User.id
    ).add_columns(database.User.username)

    if user_id:
        query = query.filter(database.AuditLog.user_id == user_id)

    results = query.order_by(
        database.AuditLog.created_at.desc(), database.AuditLog.id.desc()
    ).offset(skip).limit(limit).all()

    audit_logs = []
    for audit_log, username in results:
        log_dict = {
            "id": audit_log.id,
            "user_id": audit_log.user_id,
            "username": username,
            "action": audit_log.action,
            "resource_type": audit_log.resource_type,
            "resource_id": audit_log.resource_id,
            "details": audit_log.details,
            "created_at": audit_log.created_at
        }
        audit_logs.append(schemas.AuditLog(**log_dict))

    return audit_logs


# Shared Credentials CRUD
def create_shared_credential(db: Session, shared_credential: schemas.SharedCredentialCreate, owner_user_id: int):
    # Ověř, že vlastník může sdílet toto heslo
    credential = db.query(database.Credential).filter(
        and_(database.Credential.id == shared_credential.credential_id,
             database.Credential.user_id == owner_user_id)
    ).first()

    if not credential:
        return None

    # Ověř, že příjemce existuje
    recipient = db.query(database.User).filter(database.User.id == shared_credential.recipient_user_id).first()
    if not recipient:
        return None

    # Ověř, že heslo již není sdíleno s tímto uživatelem
    existing_share = db.query(database.SharedCredential).filter(
        and_(database.SharedCredential.credential_id == shared_credential.credential_id,
             database.SharedCredential.owner_user_id == owner_user_id,
             database.SharedCredential.recipient_user_id == shared_credential.recipient_user_id)
    ).first()

    if existing_share:
        return None

    db_shared = database.SharedCredential(
        credential_id=shared_credential.credential_id,
        owner_user_id=owner_user_id,
        recipient_user_id=shared_credential.recipient_user_id,
        encrypted_sharing_key=shared_credential.encrypted_sharing_key,
        encrypted_shared_data=shared_credential.encrypted_shared_data,
        sharing_iv=shared_credential.sharing_iv
    )

    db.add(db_shared)
    db.commit()
    db.refresh(db_shared)
    return db_shared

def get_shared_credentials_received(db: Session, user_id: int, skip: int = 0, limit: int = 100):
    query = db.query(database.SharedCredential).join(
        database.Credential, database.SharedCredential.credential_id == database.Credential.id
    ).join(
        database.User, database.SharedCredential.owner_user_id == database.User.id
    ).filter(
        database.SharedCredential.recipient_user_id == user_id
    ).order_by(database.SharedCredential.created_at.desc(), database.SharedCredential.id)

    # Get total count
    total = query.count()

    # Get paginated items
    items = query.offset(skip).limit(limit).all()

    return {"items": items, "total": total}

def get_shared_credentials_owned(db: Session, user_id: int):
    return db.query(database.SharedCredential).join(
        database.Credential, database.SharedCredential.credential_id == database.Credential.id
    ).filter(
        database.SharedCredential.owner_user_id == user_id
    ).order_by(database.SharedCredential.id).all()

def delete_shared_credential(db: Session, shared_credential_id: int, user_id: int):
    # Sdílení může zrušit vlastník i příjemce
    db_shared = db.query(database.SharedCredential).filter(
        and_(database.SharedCredential.id == shared_credential_id,
             or_(database.SharedCredential.owner_user_id == user_id,
                 database.SharedCredential.recipient_user_id == user_id))
    ).first()

    if db_shared:
        db.delete(db_shared)
        db.commit()
        return True
    return False

def get_user_public_key(db: Session, user_id: int):
    user = db.query(database.User).filter(database.User.id == user_id).first()
    if user and user.public_key:
        return {"id": user.id, "username": user.username, "public_key": user.public_key}
    return None

def find_user_for_sharing(db: Session, username: str, current_user_id: int):
    """Exact match only, so nobody can browse the list of users."""
    return db.query(database.User).filter(
        and_(database.User.username == username, database.User.id != current_user_id)
    ).first()


def get_shared_credential_users(db: Session, credential_id: int, owner_user_id: int):
    """Získá seznam uživatelů, se kterými je sdíleno dané heslo"""
    # Ověř, že vlastník může vidět toto heslo
    credential = db.query(database.Credential).filter(
        and_(database.Credential.id == credential_id,
             database.Credential.user_id == owner_user_id)
    ).first()

    if not credential:
        return None

    # Získej všechna sdílení pro toto heslo
    shared_credentials = db.query(database.SharedCredential).filter(
        and_(database.SharedCredential.credential_id == credential_id,
             database.SharedCredential.owner_user_id == owner_user_id)
    ).all()

    result = []
    for shared in shared_credentials:
        user = db.query(database.User).filter(database.User.id == shared.recipient_user_id).first()
        if user:
            result.append({
                "id": user.id,
                "username": user.username,
                "shared_credential_id": shared.id,
                "encrypted_sharing_key": shared.encrypted_sharing_key,
                "encrypted_shared_data": shared.encrypted_shared_data,
                "sharing_iv": shared.sharing_iv,
                "created_at": shared.created_at
            })

    return result


def delete_shared_credential_by_ids(db: Session, credential_id: int, recipient_user_id: int, owner_user_id: int):
    """Smaže sdílení hesla podle ID hesla a ID příjemce"""
    # Ověř, že vlastník může smazat toto sdílení
    credential = db.query(database.Credential).filter(
        and_(database.Credential.id == credential_id,
             database.Credential.user_id == owner_user_id)
    ).first()

    if not credential:
        return False

    # Najdi sdílení podle ID hesla a ID příjemce
    db_shared = db.query(database.SharedCredential).filter(
        and_(database.SharedCredential.credential_id == credential_id,
             database.SharedCredential.recipient_user_id == recipient_user_id,
             database.SharedCredential.owner_user_id == owner_user_id)
    ).first()

    if db_shared:
        db.delete(db_shared)
        db.commit()
        return True
    return False


def update_shared_credential(db: Session, credential_id: int, recipient_user_id: int, owner_user_id: int,
                            shared_credential: schemas.SharedCredentialUpdate):
    """Aktualizuje sdílené heslo"""
    # Ověř, že vlastník může aktualizovat toto sdílení
    credential = db.query(database.Credential).filter(
        and_(database.Credential.id == credential_id,
             database.Credential.user_id == owner_user_id)
    ).first()

    if not credential:
        return None

    # Najdi sdílení podle ID hesla a ID příjemce
    db_shared = db.query(database.SharedCredential).filter(
        and_(database.SharedCredential.credential_id == credential_id,
             database.SharedCredential.recipient_user_id == recipient_user_id,
             database.SharedCredential.owner_user_id == owner_user_id)
    ).first()

    if db_shared:
        db_shared.encrypted_sharing_key = shared_credential.encrypted_sharing_key
        db_shared.encrypted_shared_data = shared_credential.encrypted_shared_data
        db_shared.sharing_iv = shared_credential.sharing_iv

        db.commit()
        db.refresh(db_shared)
        return db_shared
    return None
