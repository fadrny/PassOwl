import time

import pytest
from conftest import b64, envelope
from fastapi.testclient import TestClient
from sqlalchemy import func, select, text

from app import cli, database
from app.main import app


def new_password(current: str, **changes) -> dict:
    return {
        "current_auth_key": b64(f"auth-{current}", 32), "auth_key": b64("changed", 32), "kdf_salt": b64("other", 16),
        "kdf_iterations": 700_000, "wrapped_vault_key": envelope("rewrapped"),
    } | changes


def login(client, username, auth_key):
    return client.post("/auth/login", json={"username": username, "auth_key": auth_key})


def test_password_change(client, alice):
    old = dict(alice.headers)
    response = alice.request("PUT", "/users/me/password", json=new_password("alice"))
    assert response.status_code == 200, response.text

    assert client.get("/users/me", headers=old).status_code == 401
    alice.headers = {"Authorization": f"Bearer {response.json()['access_token']}"}
    assert alice.get("/users/me").status_code == 200

    assert login(client, "alice", b64("auth-alice", 32)).status_code == 401
    session = login(client, "alice", b64("changed", 32))
    assert session.json()["keys"]["wrapped_vault_key"] == envelope("rewrapped")
    kdf = client.get("/auth/kdf", params={"username": "alice"}).json()
    assert kdf == {"kdf_salt": b64("other", 16), "kdf_iterations": 700_000}


def test_password_change_needs_the_current_password(client, alice):
    body = new_password("alice", current_auth_key=b64("wrong", 32))
    assert alice.request("PUT", "/users/me/password", json=body).status_code == 403
    assert alice.get("/users/me").status_code == 200
    assert login(client, "alice", b64("auth-alice", 32)).status_code == 200


def test_password_change_cannot_weaken_the_kdf(alice):
    assert alice.request("PUT", "/users/me/password", json=new_password("alice", kdf_iterations=1)).status_code == 422


@pytest.mark.parametrize("path, body", [
    ("/users/me/password", new_password("alice", current_auth_key=b64("wrong", 32))),
    ("/users/me/delete", {"auth_key": b64("wrong", 32)}),
])
def test_guessing_with_a_stolen_token_is_throttled(alice, path, body):
    method = "PUT" if path.endswith("password") else "POST"
    codes = [alice.request(method, path, json=body).status_code for _ in range(12)]
    assert codes[0] == 403 and codes[-1] == 429


def test_account_deletion(client, alice, bob, db):
    alice.share(alice.create("credentials"), bob)
    bob.share(bob.create("credentials"), alice)
    alice.create("notes")
    alice.create("categories")
    assert alice.post("/users/me/delete", json={"auth_key": b64("wrong", 32)}).status_code == 403
    assert alice.post("/users/me/delete", json={"auth_key": b64("auth-alice", 32)}).status_code == 204

    assert alice.get("/users/me").status_code == 401
    assert login(client, "alice", b64("auth-alice", 32)).status_code == 401
    assert bob.get("/shares").json() == {"sent": [], "received": []}
    assert len(bob.get("/credentials").json()) == 1
    for model in (database.SecureNote, database.PasswordCategory, database.SharedCredential):
        assert db.scalar(select(func.count()).select_from(model)) == 0


def test_import_is_all_or_nothing(alice, bob):
    def item(number):
        return {
            "id": f"00000000-0000-4000-8000-{number:012}", "meta": envelope("m"), "secret": envelope("s"),
            "category_ids": [],
        }

    assert len(alice.post("/credentials/import", json={"items": [item(n) for n in range(100)]}).json()) == 100
    assert alice.post("/credentials/import", json={"items": [item(n) for n in range(101, 202)]}).status_code == 422
    # One identifier exists already, so nothing of the batch is saved
    assert alice.post("/credentials/import", json={"items": [item(500), item(5)]}).status_code == 409
    assert len(alice.get("/credentials").json()) == 100
    # Somebody else's category
    foreign = bob.create("categories")["id"]
    body = {"items": [item(600) | {"category_ids": [foreign]}]}
    assert alice.post("/credentials/import", json=body).status_code == 400


def test_import_respects_the_quota(alice, monkeypatch):
    from app import limits
    monkeypatch.setitem(limits.MAX_ITEMS, database.Credential, 1)
    items = [
        {"id": f"00000000-0000-4000-8000-{n:012}", "meta": envelope("m"), "secret": envelope("s")} for n in range(2)
    ]
    assert alice.post("/credentials/import", json={"items": items}).status_code == 409
    assert alice.post("/credentials/import", json={"items": items[:1]}).status_code == 201


def test_admin_command(alice, capsys):
    assert alice.get("/admin/users").status_code == 403
    cli.main(["grant-admin", "Alice"])
    assert alice.get("/admin/users").status_code == 200
    cli.main(["grant-admin", "alice"])
    cli.main(["revoke-admin", "alice"])
    assert alice.get("/admin/users").status_code == 403
    assert "Nothing to change" in capsys.readouterr().out
    with pytest.raises(SystemExit, match="does not exist"):
        cli.main(["grant-admin", "nobody"])


def test_old_logs_are_deleted_when_the_api_starts(alice, db):
    db.execute(text("UPDATE audit_logs SET created_at = now() - interval '91 days' WHERE action = 'USER_REGISTERED'"))
    db.commit()
    with TestClient(app):
        deadline = time.monotonic() + 15
        while time.monotonic() < deadline:
            time.sleep(0.05)
            db.rollback()
            actions = set(db.scalars(select(database.AuditLog.action)))
            if "USER_REGISTERED" not in actions:
                break
    assert actions == {"LOGIN_SUCCESS"}
