"""Recovery code, two-factor login, trusted devices: how it works and how it could be attacked."""
import base64
import time
from datetime import datetime, timedelta, timezone

import pytest
from conftest import b64, envelope
from sqlalchemy import select

from app import cli, database, maintenance, throttle, two_factor

SECRET = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"
PASSWORD = {"auth_key": b64("auth-alice", 32)}
WRONG = {"auth_key": b64("wrong", 32)}
RECOVERY = {"recovery_key": b64("code", 32), "recovery_wrapped_vault_key": envelope("by-code")}


def code(offset=0) -> str:
    return two_factor._code(SECRET, int(time.time()) // two_factor.TOTP_PERIOD + offset)


@pytest.fixture
def protected(alice, db):
    """Alice with a recovery code and two-factor login. The setup code counts as unused."""
    assert alice.put("/users/me/recovery", json=PASSWORD | RECOVERY).status_code == 200
    response = alice.put("/users/me/two-factor", json=PASSWORD | {"secret": SECRET, "code": code()})
    assert response.status_code == 200, response.text
    forget_last_step(db, alice)
    return alice


def forget_last_step(db, account):
    db.rollback()
    db.get(database.User, account.id).totp_last_step = None
    db.commit()


def login(client, **changes):
    return client.post("/auth/login", json={"username": "alice"} | PASSWORD | changes)


def second_step(client, ticket, **changes):
    body = {"ticket": ticket, "code": code(), "device_name": "Test"} | changes
    return client.post("/auth/login/code", json=body)


# RFC 6238, Appendix B. The last six digits of the published eight-digit codes.
@pytest.mark.parametrize("seconds, expected", [
    (59, "287082"), (1111111109, "081804"), (1111111111, "050471"), (1234567890, "005924"),
    (2000000000, "279037"), (20000000000, "353130"),
])
def test_codes_match_the_standard(seconds, expected):
    secret = base64.b32encode(b"12345678901234567890").decode()
    assert two_factor._code(secret, seconds // 30) == expected


def test_password_confirmation_returns_the_wrapped_key(alice):
    assert alice.post("/users/me/confirm", json=PASSWORD).json() == {"wrapped_vault_key": envelope("vault-alice")}
    assert alice.post("/users/me/confirm", json=WRONG).status_code == 403


def test_password_alone_does_not_open_a_protected_account(client, protected):
    response = login(client)
    assert response.status_code == 200 and set(response.json()) == {"ticket", "has_passkey"}
    session = second_step(client, response.json()["ticket"])
    assert session.status_code == 200, session.text
    assert session.json()["keys"]["wrapped_vault_key"] == envelope("vault-alice")
    assert session.json()["user"]["two_factor"] is True
    # A wrong password never reveals that two-factor login is on
    assert login(client, **WRONG).status_code == 401


def test_two_factor_needs_a_recovery_code_and_the_password(alice):
    setup = {"secret": SECRET, "code": code()}
    assert alice.put("/users/me/two-factor", json=PASSWORD | setup).status_code == 409
    alice.put("/users/me/recovery", json=PASSWORD | RECOVERY)
    assert alice.put("/users/me/two-factor", json=WRONG | setup).status_code == 403
    assert alice.put("/users/me/two-factor", json=PASSWORD | setup | {"code": "000000"}).status_code == 400
    assert alice.put("/users/me/two-factor", json=PASSWORD | setup | {"secret": "AAAA"}).status_code == 422
    assert alice.get("/users/me").json()["two_factor"] is False


def test_a_ticket_is_not_an_access_token_and_the_other_way_round(client, protected):
    ticket = login(client).json()["ticket"]
    assert client.get("/users/me", headers={"Authorization": f"Bearer {ticket}"}).status_code == 401
    assert second_step(client, protected.session["access_token"][:100]).status_code == 401


def test_a_ticket_works_once_and_only_for_its_purpose(client, protected, db):
    ticket = login(client).json()["ticket"]
    finish = {"ticket": ticket, "auth_key": b64("evil", 32), "kdf_salt": b64("s", 16), "kdf_iterations": 600_000,
              "wrapped_vault_key": envelope("evil")} | RECOVERY
    assert client.post("/auth/recovery/finish", json=finish).status_code == 401
    assert second_step(client, ticket).status_code == 200
    forget_last_step(db, protected)
    assert second_step(client, ticket).status_code == 401


def test_a_ticket_expires(client, protected, db):
    ticket = login(client).json()["ticket"]
    db.query(database.AuthTicket).update({"expires_at": datetime.now(timezone.utc)})
    db.commit()
    assert second_step(client, ticket).status_code == 401
    maintenance.clean_up()
    assert db.scalar(select(database.AuthTicket)) is None


def test_a_code_works_only_once(client, protected):
    used = code()
    assert second_step(client, login(client).json()["ticket"], code=used).status_code == 200
    assert second_step(client, login(client).json()["ticket"], code=used).status_code == 403
    # An older code that was never used is refused as well
    assert second_step(client, login(client).json()["ticket"], code=code(-1)).status_code == 403


def test_the_setup_code_cannot_be_replayed(client, alice):
    alice.put("/users/me/recovery", json=PASSWORD | RECOVERY)
    used = code()
    alice.put("/users/me/two-factor", json=PASSWORD | {"secret": SECRET, "code": used})
    assert second_step(client, login(client).json()["ticket"], code=used).status_code == 403


def test_guessing_codes_is_limited_across_addresses(client, protected, monkeypatch):
    addresses = iter(range(1000))
    monkeypatch.setattr(throttle, "client_ip", lambda request: f"10.0.0.{next(addresses)}")
    statuses = [second_step(client, login(client).json()["ticket"], code="000000").status_code for _ in range(12)]
    assert statuses == [403] * 10 + [429] * 2
    # The limit is shared by both ways through the second step
    body = {"ticket": login(client).json()["ticket"], "recovery_key": RECOVERY["recovery_key"]}
    assert client.post("/auth/login/recovery", json=body).status_code == 429


def test_the_secret_is_encrypted_and_bound_to_its_user(protected, bob, db, monkeypatch):
    alice = db.get(database.User, protected.id)
    assert SECRET not in alice.totp_secret
    assert two_factor._decrypt_secret(alice) == SECRET
    other = db.get(database.User, bob.id)
    other.totp_secret = alice.totp_secret
    assert two_factor._decrypt_secret(other) is None


def test_trusted_device_skips_the_second_step(client, protected, bob, db):
    token = second_step(client, login(client).json()["ticket"], device_name="Edge").json()["device_token"]
    assert "access_token" in login(client, device_token=token).json()
    assert login(client, device_token=token, **WRONG).status_code == 401
    assert "ticket" in login(client, device_token=token + "x").json()

    device, = protected.get("/users/me/devices").json()
    assert device["name"] == "Edge" and "token" not in str(device)
    assert bob.get("/users/me/devices").json() == []
    assert bob.delete(f"/users/me/devices/{device['id']}").status_code == 404
    assert protected.delete(f"/users/me/devices/{device['id']}").status_code == 204
    assert "ticket" in login(client, device_token=token).json()


@pytest.mark.parametrize("remember, hours", [(False, 12), (True, 30 * 24)])
def test_how_long_a_device_is_trusted(client, protected, db, remember, hours):
    token = second_step(client, login(client).json()["ticket"], remember=remember).json()["device_token"]
    device = db.scalar(select(database.TrustedDevice))
    remaining = device.expires_at - datetime.now(timezone.utc)
    assert timedelta(hours=hours) - remaining < timedelta(minutes=1)
    device.expires_at = datetime.now(timezone.utc)
    db.commit()
    assert "ticket" in login(client, device_token=token).json()
    assert protected.get("/users/me/devices").json() == []


def test_a_device_token_works_only_for_its_user(client, protected, bob, db):
    token = second_step(client, login(client).json()["ticket"]).json()["device_token"]
    db.scalar(select(database.TrustedDevice)).user_id = bob.id
    db.commit()
    assert "ticket" in login(client, device_token=token).json()


@pytest.mark.parametrize("action", ["password", "logout", "disable-and-enable"])
def test_what_ends_trust_in_devices(client, protected, db, action):
    token = second_step(client, login(client).json()["ticket"]).json()["device_token"]
    if action == "password":
        body = {"current_auth_key": PASSWORD["auth_key"], "auth_key": PASSWORD["auth_key"],
                "kdf_salt": b64("s", 16), "kdf_iterations": 600_000, "wrapped_vault_key": envelope()}
        assert protected.put("/users/me/password", json=body).status_code == 200
    elif action == "logout":
        assert protected.post("/auth/logout-everywhere").status_code == 204
    else:
        assert protected.post("/users/me/two-factor/disable", json=WRONG).status_code == 403
        assert protected.post("/users/me/two-factor/disable", json=PASSWORD).json()["two_factor"] is False
        assert "access_token" in login(client).json()
        protected.put("/users/me/two-factor", json=PASSWORD | {"secret": SECRET, "code": code()})
    assert "ticket" in login(client, device_token=token).json()


def test_lost_phone(client, protected):
    ticket = login(client).json()["ticket"]
    path = "/auth/login/recovery"
    assert client.post(path, json={"ticket": ticket, "recovery_key": b64("bad", 32)}).status_code == 403
    session = client.post(path, json={"ticket": ticket, "recovery_key": RECOVERY["recovery_key"]})
    assert session.status_code == 200, session.text
    user = session.json()["user"]
    assert (user["two_factor"], user["recovery_created_at"]) == (False, None)
    # The code is used up
    start = {"username": "alice", "recovery_key": RECOVERY["recovery_key"]}
    assert client.post("/auth/recovery", json=start).status_code == 401


def recover(client, ticket):
    return client.post("/auth/recovery/finish", json={
        "ticket": ticket, "auth_key": b64("new", 32), "kdf_salt": b64("new", 16), "kdf_iterations": 600_000,
        "wrapped_vault_key": envelope("by-new-password"), "recovery_key": b64("new-code", 32),
        "recovery_wrapped_vault_key": envelope("by-new-code"),
    })


def test_forgotten_master_password(client, protected):
    device = second_step(client, login(client).json()["ticket"]).json()["device_token"]
    start = {"username": "alice", "recovery_key": RECOVERY["recovery_key"]}
    started = client.post("/auth/recovery", json=start).json()
    assert started["recovery_wrapped_vault_key"] == envelope("by-code")
    # Nothing changes until a new password is set
    assert protected.get("/users/me").status_code == 200

    session = recover(client, started["ticket"])
    assert session.status_code == 200, session.text
    assert session.json()["user"]["two_factor"] is False
    assert recover(client, started["ticket"]).status_code == 401
    assert protected.get("/users/me").status_code == 401
    assert login(client, device_token=device).status_code == 401
    keys = login(client, auth_key=b64("new", 32)).json()["keys"]
    assert keys["wrapped_vault_key"] == envelope("by-new-password")
    assert client.post("/auth/recovery", json=start).status_code == 401
    new = client.post("/auth/recovery", json=start | {"recovery_key": b64("new-code", 32)})
    assert new.json()["recovery_wrapped_vault_key"] == envelope("by-new-code")


def test_recovery_reveals_nothing_about_accounts(client, protected, bob):
    answers = [
        client.post("/auth/recovery", json={"username": name, "recovery_key": b64("bad", 32)})
        for name in ("alice", "bob", "nobody")
    ]
    assert {(a.status_code, a.text) for a in answers} == {(401, answers[0].text)}


def test_guessing_recovery_codes_is_limited(client, protected):
    body = {"username": "alice", "recovery_key": b64("bad", 32)}
    assert [client.post("/auth/recovery", json=body).status_code for _ in range(11)] == [401] * 10 + [429]


def test_a_password_change_cancels_an_unfinished_recovery(client, protected):
    start = {"username": "alice", "recovery_key": RECOVERY["recovery_key"]}
    ticket = client.post("/auth/recovery", json=start).json()["ticket"]
    protected.post("/auth/logout-everywhere")
    assert recover(client, ticket).status_code == 401


def test_recovery_code_needs_the_password(alice):
    assert alice.put("/users/me/recovery", json=WRONG | RECOVERY).status_code == 403
    assert alice.get("/users/me").json()["recovery_created_at"] is None


def test_security_state_is_not_shown_to_administrators(protected, bob, grant_admin):
    grant_admin(bob)
    users = bob.get("/admin/users").text
    assert "alice" in users and "two_factor" not in users and "recovery" not in users


def test_own_activity(client, protected, bob):
    login(client, **WRONG)
    second_step(client, login(client).json()["ticket"], code="000000")
    protected.create("notes")
    actions = [entry["action"] for entry in protected.get("/users/me/activity").json()]
    assert actions == ["SECOND_STEP_FAILED", "SECOND_STEP_REQUIRED", "LOGIN_FAILED", "TWO_FACTOR_ENABLED",
                       "RECOVERY_CODE_CREATED", "LOGIN_SUCCESS", "USER_REGISTERED"]
    assert len(bob.get("/users/me/activity").json()) == 2


def test_operator_can_turn_off_two_factor_login(client, protected, capsys):
    cli.main(["disable-two-factor", "alice"])
    cli.main(["disable-two-factor", "alice"])
    assert "Nothing to change" in capsys.readouterr().out
    assert "access_token" in login(client).json()
