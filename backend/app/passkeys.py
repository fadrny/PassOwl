"""Passkeys (WebAuthn): challenges and signature checks.

A passkey proves who is logging in with a signature. It can also open the vault: the browser
gets a secret from the authenticator (the PRF extension) and uses it to unwrap the vault key.
That secret never reaches this server, only the wrapped key is stored here.
"""
import json
import secrets
from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session
from webauthn import (
    generate_authentication_options,
    generate_registration_options,
    options_to_json,
    verify_authentication_response,
    verify_registration_response,
)
from webauthn.helpers import base64url_to_bytes, bytes_to_base64url
from webauthn.helpers.cose import COSEAlgorithmIdentifier
from webauthn.helpers.exceptions import WebAuthnException
from webauthn.helpers.structs import (
    AuthenticatorSelectionCriteria,
    PublicKeyCredentialDescriptor,
    ResidentKeyRequirement,
    UserVerificationRequirement,
)

from . import two_factor
from .config import get_settings
from .database import Passkey, User

ALGORITHMS = [
    COSEAlgorithmIdentifier.ECDSA_SHA_256,
    COSEAlgorithmIdentifier.EDDSA,
    COSEAlgorithmIdentifier.RSASSA_PKCS1_v1_5_SHA_256,
]
TIMEOUT_MS = 120_000


def _descriptors(user: User) -> list[PublicKeyCredentialDescriptor]:
    return [PublicKeyCredentialDescriptor(id=base64url_to_bytes(key.credential_id)) for key in user.passkeys]


def registration_options(db: Session, user: User) -> tuple[str, dict]:
    """Options for the browser and the single-use ticket that holds the challenge."""
    if user.passkey_handle is None:
        # Random, because the authenticator may show or sync it
        user.passkey_handle = secrets.token_urlsafe(48)
    challenge = secrets.token_bytes(32)
    options = generate_registration_options(
        rp_id=get_settings().passkey_rp_id,
        rp_name="PassOwl",
        user_id=base64url_to_bytes(user.passkey_handle),
        user_name=user.username,
        challenge=challenge,
        timeout=TIMEOUT_MS,
        authenticator_selection=AuthenticatorSelectionCriteria(
            resident_key=ResidentKeyRequirement.REQUIRED, user_verification=UserVerificationRequirement.REQUIRED,
        ),
        exclude_credentials=_descriptors(user),
        supported_pub_key_algs=ALGORITHMS,
    )
    ticket = two_factor.create_ticket(db, two_factor.PASSKEY_ADD, user, bytes_to_base64url(challenge))
    return ticket, json.loads(options_to_json(options))


def verify_registration(challenge: str, credential: dict) -> Passkey:
    settings = get_settings()
    try:
        verified = verify_registration_response(
            credential=credential,
            expected_challenge=base64url_to_bytes(challenge),
            expected_rp_id=settings.passkey_rp_id,
            expected_origin=settings.allowed_origins,
            require_user_verification=True,
            supported_pub_key_algs=ALGORITHMS,
        )
    except (WebAuthnException, ValueError) as error:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "The passkey was not accepted") from error
    return Passkey(
        credential_id=bytes_to_base64url(verified.credential_id),
        public_key=bytes_to_base64url(verified.credential_public_key),
        sign_count=verified.sign_count,
    )


def login_options(db: Session, user: User | None) -> tuple[str, dict]:
    """Without a user the browser offers every passkey it has for this site."""
    challenge = secrets.token_bytes(32)
    options = generate_authentication_options(
        rp_id=get_settings().passkey_rp_id,
        challenge=challenge,
        timeout=TIMEOUT_MS,
        allow_credentials=_descriptors(user) if user else [],
        user_verification=UserVerificationRequirement.REQUIRED,
    )
    ticket = two_factor.create_ticket(db, two_factor.PASSKEY_LOGIN, user, bytes_to_base64url(challenge))
    return ticket, json.loads(options_to_json(options))


def find(db: Session, credential: dict) -> Passkey | None:
    """The stored passkey, locked so that its use counter cannot be raced."""
    credential_id = credential.get("id")
    if not isinstance(credential_id, str):
        return None
    return db.scalar(select(Passkey).where(Passkey.credential_id == credential_id).with_for_update())


def use(passkey: Passkey, challenge: str, credential: dict) -> bool:
    """Check the signature. A counter that did not grow means a copied passkey and is refused."""
    settings = get_settings()
    try:
        verified = verify_authentication_response(
            credential=credential,
            expected_challenge=base64url_to_bytes(challenge),
            expected_rp_id=settings.passkey_rp_id,
            expected_origin=settings.allowed_origins,
            credential_public_key=base64url_to_bytes(passkey.public_key),
            credential_current_sign_count=passkey.sign_count,
            require_user_verification=True,
        )
        handle = base64url_to_bytes(credential["response"]["userHandle"])
    except (WebAuthnException, ValueError, KeyError, TypeError):
        return False
    if handle != base64url_to_bytes(passkey.user.passkey_handle):
        return False
    passkey.sign_count = verified.new_sign_count
    passkey.last_used_at = datetime.now(timezone.utc)
    return True
