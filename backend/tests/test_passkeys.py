"""Passkeys, tested with a small software authenticator that can also misbehave."""
import hashlib
import json
from datetime import datetime, timezone

import cbor2
import pytest
from conftest import b64, envelope
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives.hashes import SHA256
from sqlalchemy import select
from test_security import PASSWORD, RECOVERY, SECRET, WRONG, code, login, recover
from webauthn.helpers import base64url_to_bytes, bytes_to_base64url

from app import database

ORIGIN = "https://app.example"
PRESENT, VERIFIED, ATTESTED = 0x01, 0x04, 0x40


class Authenticator:
    """What a phone or a computer does with a passkey. Attributes can be changed to simulate attacks."""

    def __init__(self, seed="passkey"):
        self.id = hashlib.sha256(seed.encode()).digest()
        self.key = ec.generate_private_key(ec.SECP256R1())
        self.origin, self.rp_id = ORIGIN, "app.example"
        self.flags = PRESENT | VERIFIED
        self.counter = 0
        self.handle = None

    def _client_data(self, kind, challenge):
        data = {"type": kind, "challenge": challenge, "origin": self.origin, "crossOrigin": False}
        return json.dumps(data).encode()

    def _auth_data(self, flags=0):
        rp_hash = hashlib.sha256(self.rp_id.encode()).digest()
        return rp_hash + bytes([self.flags | flags]) + self.counter.to_bytes(4, "big")

    def _answer(self, **response):
        encoded = {name: bytes_to_base64url(value) for name, value in response.items()}
        credential_id = bytes_to_base64url(self.id)
        return {"id": credential_id, "rawId": credential_id, "type": "public-key", "response": encoded}

    def create(self, options):
        self.handle = base64url_to_bytes(options["user"]["id"])
        point = self.key.public_key().public_numbers()
        public_key = cbor2.dumps({
            1: 2, 3: -7, -1: 1, -2: point.x.to_bytes(32, "big"), -3: point.y.to_bytes(32, "big"),
        })
        auth_data = self._auth_data(ATTESTED) + bytes(16) + len(self.id).to_bytes(2, "big") + self.id + public_key
        return self._answer(
            clientDataJSON=self._client_data("webauthn.create", options["challenge"]),
            attestationObject=cbor2.dumps({"fmt": "none", "attStmt": {}, "authData": auth_data}),
        )

    def get(self, options):
        client_data, auth_data = self._client_data("webauthn.get", options["challenge"]), self._auth_data()
        signature = self.key.sign(auth_data + hashlib.sha256(client_data).digest(), ec.ECDSA(SHA256()))
        return self._answer(
            clientDataJSON=client_data, authenticatorData=auth_data, signature=signature, userHandle=self.handle,
        )


def add(account, authenticator, **changes):
    password = {"auth_key": b64(f"auth-{account.username}", 32)}
    started = account.post("/users/me/passkeys/options", json=password).json()
    body = {"ticket": started["ticket"], "credential": authenticator.create(started["options"]),
            "name": "Phone", "wrapped_vault_key": envelope("by-passkey")} | changes
    return account.post("/users/me/passkeys", json=body)


def start(client, login_ticket=None):
    return client.post("/auth/login/passkey/options", json={"login_ticket": login_ticket}).json()


def passkey_login(client, authenticator, started=None, **changes):
    started = started or start(client)
    body = {"ticket": started["ticket"], "credential": authenticator.get(started["options"]), "device_name": "Test"}
    return client.post("/auth/login/passkey", json=body | changes)


@pytest.fixture
def phone(alice):
    authenticator = Authenticator()
    response = add(alice, authenticator)
    assert response.status_code == 201, response.text
    return authenticator


def test_a_passkey_opens_the_vault(client, alice, phone):
    session = passkey_login(client, phone)
    assert session.status_code == 200, session.text
    assert session.json()["passkey_vault_key"] == envelope("by-passkey")
    assert session.json()["user"]["username"] == "alice"
    assert alice.get("/users/me").json()["passkey_count"] == 1
    passkey, = alice.get("/users/me/passkeys").json()
    assert passkey["opens_vault"] is True and passkey["last_used_at"] is not None
    assert "public_key" not in passkey and "wrapped_vault_key" not in passkey


def test_options_reveal_nobody_and_require_verification(client, alice, phone):
    options = start(client)["options"]
    assert options["allowCredentials"] == [] and options["userVerification"] == "required"
    created = alice.post("/users/me/passkeys/options", json=PASSWORD).json()["options"]
    assert created["authenticatorSelection"]["residentKey"] == "required"
    assert created["authenticatorSelection"]["userVerification"] == "required"
    assert [key["id"] for key in created["excludeCredentials"]] == [bytes_to_base64url(phone.id)]
    assert base64url_to_bytes(created["user"]["id"]) == phone.handle and len(phone.handle) == 48


def test_adding_needs_the_password(alice):
    assert alice.post("/users/me/passkeys/options", json=WRONG).status_code == 403


@pytest.mark.parametrize("change", [
    {"origin": "https://evil.example"}, {"rp_id": "evil.example"}, {"flags": PRESENT}, {"flags": VERIFIED},
])
def test_untrustworthy_answers_are_refused(client, alice, change):
    bad = Authenticator("bad")
    vars(bad).update(change)
    assert add(alice, bad).status_code == 400
    good = Authenticator()
    assert add(alice, good).status_code == 201
    vars(good).update(change)
    response = passkey_login(client, good)
    assert response.status_code == 401 and "keys" not in response.text


def test_a_signature_by_another_key_is_refused(client, phone):
    phone.key = ec.generate_private_key(ec.SECP256R1())
    assert passkey_login(client, phone).status_code == 401


def test_a_challenge_works_once(client, phone):
    started = start(client)
    assert passkey_login(client, phone, started).status_code == 200
    assert passkey_login(client, phone, started).status_code == 401


def test_a_failed_attempt_uses_up_the_challenge(client, phone):
    started = start(client)
    key, phone.key = phone.key, ec.generate_private_key(ec.SECP256R1())
    assert passkey_login(client, phone, started).status_code == 401
    phone.key = key
    assert passkey_login(client, phone, started).status_code == 401


def test_an_answer_to_another_challenge_is_refused(client, phone):
    old, new = start(client), start(client)
    assert passkey_login(client, phone, {"ticket": new["ticket"], "options": old["options"]}).status_code == 401


def test_a_challenge_expires(client, phone, db):
    started = start(client)
    db.query(database.AuthTicket).update({"expires_at": datetime.now(timezone.utc)})
    db.commit()
    assert passkey_login(client, phone, started).status_code == 401


def test_a_copied_passkey_is_noticed(client, phone):
    phone.counter = 5
    assert passkey_login(client, phone).status_code == 200
    assert passkey_login(client, phone).status_code == 401
    phone.counter = 6
    assert passkey_login(client, phone).status_code == 200


def test_a_passkey_cannot_claim_another_user(client, bob, phone):
    add(bob, theirs := Authenticator("bob"))
    phone.handle = theirs.handle
    assert passkey_login(client, phone).status_code == 401


def test_the_same_passkey_cannot_belong_to_two_users(bob, phone):
    assert add(bob, phone).status_code == 409


def test_a_ticket_for_adding_belongs_to_one_user(alice, bob, db):
    started = alice.post("/users/me/passkeys/options", json=PASSWORD).json()
    body = {"ticket": started["ticket"], "credential": Authenticator().create(started["options"]), "name": "Phone"}
    assert bob.post("/users/me/passkeys", json=body).status_code == 403
    db.rollback()
    assert db.scalar(select(database.Passkey)) is None


def test_removing(client, alice, bob, phone):
    path = f"/users/me/passkeys/{alice.get('/users/me/passkeys').json()[0]['id']}"
    assert bob.get("/users/me/passkeys").json() == []
    assert bob.delete(path).status_code == 404
    assert alice.delete(path).status_code == 204
    assert passkey_login(client, phone).status_code == 401
    actions = [entry["action"] for entry in alice.get("/users/me/activity").json()]
    assert actions[:2] == ["PASSKEY_REMOVED", "PASSKEY_ADDED"]


def test_a_passkey_without_a_secret_does_not_replace_the_password(client, alice):
    authenticator = Authenticator()
    assert add(alice, authenticator, wrapped_vault_key=None).json()["opens_vault"] is False
    response = passkey_login(client, authenticator)
    assert response.status_code == 409 and "keys" not in response.text


@pytest.mark.parametrize("credential", [
    {}, {"id": 1}, {"id": "x", "response": None}, {"id": "x", "junk": "y" * 30_000},
])
def test_malformed_answers(client, alice, phone, credential):
    started = start(client)
    body = {"ticket": started["ticket"], "credential": credential, "device_name": "Test"}
    assert client.post("/auth/login/passkey", json=body).status_code in (401, 422)
    known = {"id": bytes_to_base64url(phone.id)} | {k: v for k, v in credential.items() if k == "response"}
    body = {"ticket": start(client)["ticket"], "credential": known, "device_name": "Test"}
    assert client.post("/auth/login/passkey", json=body).status_code == 401


@pytest.fixture
def two_factor(alice, phone):
    alice.put("/users/me/recovery", json=PASSWORD | RECOVERY)
    alice.put("/users/me/two-factor", json=PASSWORD | {"secret": SECRET, "code": code()})


def test_a_passkey_alone_satisfies_two_factor_login(client, phone, two_factor):
    assert "access_token" in passkey_login(client, phone).json()


def test_a_passkey_as_the_second_step(client, phone, two_factor):
    first = login(client).json()
    assert first["has_passkey"] is True
    started = start(client, first["ticket"])
    assert [key["id"] for key in started["options"]["allowCredentials"]] == [bytes_to_base64url(phone.id)]
    # The challenge belongs to this login, it does not work without it
    assert passkey_login(client, phone, started).status_code == 401
    started = start(client, first["ticket"])
    session = passkey_login(client, phone, started, login_ticket=first["ticket"], remember=True)
    assert session.status_code == 200, session.text
    assert session.json()["passkey_vault_key"] is None
    assert "access_token" in login(client, device_token=session.json()["device_token"]).json()
    assert "ticket" not in start(client, first["ticket"])


def test_somebody_elses_passkey_is_not_a_second_step(client, bob, phone, two_factor):
    add(bob, theirs := Authenticator("bob"))
    ticket = login(client).json()["ticket"]
    for started in (start(client, ticket), start(client)):
        assert passkey_login(client, theirs, started, login_ticket=ticket).status_code == 401


def test_recovery_and_password_change_keep_passkeys(client, alice, phone, two_factor):
    ticket = client.post("/auth/recovery", json={"username": "alice", "recovery_key": RECOVERY["recovery_key"]}).json()
    # The app then asks the user to review them
    assert recover(client, ticket["ticket"]).json()["user"]["passkey_count"] == 1
    assert passkey_login(client, phone).status_code == 200


def test_deleting_the_account_deletes_passkeys(alice, phone, db):
    assert alice.post("/users/me/delete", json=PASSWORD).status_code == 204
    assert db.scalar(select(database.Passkey)) is None
