"""Vault items, sharing and who may touch what."""
import uuid
from datetime import datetime, timedelta, timezone

import pytest
from conftest import envelope, share_copy

from app import database, limits, maintenance

KINDS = ["credentials", "notes", "categories"]
TRASHABLE = ["credentials", "notes"]
MISSING = str(uuid.uuid4())


def update_body(kind, item, **changes):
    if kind != "credentials":
        return {"data": envelope("new"), "version": item["version"]} | changes
    return {"meta": envelope("new"), "secret": envelope("new"), "version": item["version"], "category_ids": [],
            "shares": []} | changes


@pytest.mark.parametrize("kind", KINDS)
def test_create_update_delete(alice, kind):
    item = alice.create(kind)
    updated = alice.put(f"/{kind}/{item['id']}", json=update_body(kind, item))
    assert updated.status_code == 200, updated.text
    assert updated.json()["version"] == 2 and updated.json()["updated_at"] > item["updated_at"]
    assert alice.get(f"/{kind}").json() == [updated.json()]
    assert alice.delete(f"/{kind}/{item['id']}").status_code == 204
    assert alice.get(f"/{kind}").json() == []


@pytest.mark.parametrize("kind", KINDS)
def test_stale_edit_is_refused(alice, kind):
    item = alice.create(kind)
    path = f"/{kind}/{item['id']}"
    assert [alice.put(path, json=update_body(kind, item)).status_code for _ in range(2)] == [200, 409]


@pytest.mark.parametrize("kind", KINDS)
def test_other_users_items_look_missing(alice, bob, kind):
    item = alice.create(kind)
    path = f"/{kind}/{item['id']}"
    assert bob.get(f"/{kind}").json() == []
    assert bob.put(path, json=update_body(kind, item)).status_code == 404
    assert bob.delete(path).status_code == 404
    taken = {"id": item["id"], "meta": envelope(), "secret": envelope(), "data": envelope()}
    assert bob.post(f"/{kind}", json=taken).status_code == 409
    assert alice.get(f"/{kind}").json() == [item]


ENDPOINTS = [
    ("GET", "/users/me"), ("GET", "/users/me/avatar"), ("PUT", "/users/me/avatar"),
    ("DELETE", "/users/me/avatar"), ("GET", "/users/me/contacts"),
    ("PUT", "/users/me/contacts"), ("GET", "/users/lookup"),
    ("PUT", "/users/me/password"), ("POST", "/users/me/delete"), ("POST", "/credentials/import"),
    ("GET", "/users/me/passkeys"), ("POST", "/users/me/passkeys"), ("POST", "/users/me/passkeys/options"),
    ("DELETE", "/users/me/passkeys/1"), ("POST", "/users/me/confirm"), ("PUT", "/users/me/recovery"),
    ("PUT", "/users/me/two-factor"),
    ("POST", "/users/me/two-factor/disable"), ("GET", "/users/me/devices"), ("DELETE", "/users/me/devices/1"),
    ("GET", "/users/me/activity"),
    ("POST", "/auth/renew"), ("POST", "/auth/logout-everywhere"), ("GET", "/shares"), ("POST", "/shares"),
    ("DELETE", "/shares/1"), ("GET", "/admin/users"), ("GET", "/admin/audit-logs"),
    *[(method, f"/{kind}") for kind in KINDS for method in ("GET", "POST")],
    *[(method, f"/{kind}/{MISSING}") for kind in KINDS for method in ("PUT", "DELETE")],
    *[("POST", f"/{kind}/{MISSING}/{move}") for kind in TRASHABLE for move in ("trash", "restore")],
    ("DELETE", "/trash"),
]


@pytest.mark.parametrize(("method", "path"), ENDPOINTS)
def test_login_is_required(client, method, path):
    assert client.request(method, path).status_code in (401, 403)
    assert client.request(method, path, headers={"Authorization": "Bearer x"}).status_code == 401


def test_no_endpoint_is_missing_from_the_login_test(client):
    public = {("GET", "/"), ("GET", "/health"), ("GET", "/auth/kdf"), ("POST", "/auth/register"),
              ("POST", "/auth/login"), ("POST", "/auth/login/code"), ("POST", "/auth/login/recovery"),
              ("POST", "/auth/login/passkey"), ("POST", "/auth/login/passkey/options"),
              ("POST", "/auth/recovery"), ("POST", "/auth/recovery/finish")}
    documented = set()
    for path, methods in client.get("/openapi.json").json()["paths"].items():
        for name in ("share_id", "device_id", "passkey_id"):
            path = path.replace(f"{{{name}}}", "1")
        for name in ("item_id", "credential_id"):
            path = path.replace(f"{{{name}}}", MISSING)
        documented |= {(method.upper(), path) for method in methods}
    assert documented - set(ENDPOINTS) - public == set()


@pytest.mark.parametrize("value", ["plain text", "v1.aaaa.bbbb", "v2..", envelope() + "!", "", f"{envelope()}\n"])
def test_plaintext_is_refused(alice, value):
    for kind, fields in (("credentials", ("meta", "secret")), ("notes", ("data",)), ("categories", ("data",))):
        for field in fields:
            body = {"id": str(uuid.uuid4()), "meta": envelope(), "secret": envelope(), "data": envelope()}
            assert alice.post(f"/{kind}", json=body | {field: value}).status_code == 422


def test_large_note(alice):
    assert alice.create("notes", data=envelope("n", 1_048_576))["version"] == 1


def test_storage_limits(alice, monkeypatch):
    monkeypatch.setitem(limits.MAX_ITEMS, database.PasswordCategory, 2)
    alice.create("categories")
    alice.create("categories")
    body = {"id": str(uuid.uuid4()), "data": envelope()}
    assert alice.post("/categories", json=body).status_code == 409

    monkeypatch.setattr(limits, "MAX_NOTES_BYTES", 1000)
    note = alice.create("notes")
    big = envelope("n", 2000)
    assert alice.post("/notes", json=body | {"data": big}).status_code == 409
    assert alice.put(f"/notes/{note['id']}", json={"data": big, "version": 1}).status_code == 409
    assert alice.get("/notes").json() == [note]


def test_categories_of_a_credential(alice, bob):
    mine, foreign = alice.create("categories")["id"], bob.create("categories")["id"]
    credential = alice.create("credentials", category_ids=[mine])
    assert credential["category_ids"] == [mine]
    path = f"/credentials/{credential['id']}"
    assert alice.put(path, json=update_body("credentials", credential, category_ids=[foreign])).status_code == 400
    assert alice.put(path, json=update_body("credentials", credential)).json()["category_ids"] == []

    second = alice.create("credentials", category_ids=[mine])
    alice.delete(f"/categories/{mine}")
    assert [c["category_ids"] for c in alice.get("/credentials").json() if c["id"] == second["id"]] == [[]]


def test_share_reaches_only_the_recipient(alice, bob, carol):
    credential = alice.create("credentials")
    share = alice.share(credential, bob)
    assert share.status_code == 201, share.text
    received = bob.get("/shares").json()["received"]
    assert [(s["sender"]["username"], s["data"]) for s in received] == [("alice", envelope("copy"))]
    assert alice.get("/shares").json()["sent"] == [share.json()]
    assert carol.get("/shares").json() == {"sent": [], "received": []}
    assert bob.get("/credentials").json() == []


def test_share_rules(alice, bob, carol):
    credential = alice.create("credentials")
    assert bob.share(credential, carol).status_code == 404
    assert alice.share(credential, alice).status_code == 400
    assert alice.share(credential | {"version": 2}, bob).status_code == 409
    assert [alice.share(credential, bob).status_code for _ in range(2)] == [201, 409]


def test_edit_updates_every_copy_or_nothing(alice, bob, carol):
    credential = alice.create("credentials")
    alice.share(credential, bob)
    alice.share(credential, carol)
    path = f"/credentials/{credential['id']}"

    def edit(*shares):
        return alice.put(path, json=update_body("credentials", credential, shares=list(shares))).status_code

    to_bob, to_carol = share_copy(bob, "new"), share_copy(carol, "new")
    assert [edit(), edit(to_bob), edit(to_bob, to_bob), edit(to_bob, share_copy(alice))] == [409] * 4
    assert alice.get("/credentials").json() == [credential]
    assert bob.get("/shares").json()["received"][0]["data"] == envelope("copy")

    assert edit(to_bob, to_carol) == 200
    for user in (bob, carol):
        assert user.get("/shares").json()["received"][0]["data"] == envelope("new")


def test_who_can_remove_a_share(alice, bob, carol):
    credential = alice.create("credentials")
    for remover in (bob, alice):
        share = alice.share(credential, bob).json()["id"]
        assert carol.delete(f"/shares/{share}").status_code == 404
        assert remover.delete(f"/shares/{share}").status_code == 204
        assert bob.get("/shares").json()["received"] == []


def test_deleting_a_credential_removes_its_shares(alice, bob):
    credential = alice.create("credentials")
    alice.share(credential, bob)
    assert alice.delete(f"/credentials/{credential['id']}").status_code == 204
    assert bob.get("/shares").json()["received"] == []


def test_lookup_needs_the_exact_name(alice, bob):
    def lookup(name):
        return alice.get("/users/lookup", params={"username": name})

    assert [lookup(name).status_code for name in ("%%", "bo", "alice", "nobody")] == [404] * 4
    found = lookup("Bob").json()
    assert found.keys() == {"id", "username", "encryption_public_key", "signing_public_key"}
    assert found["id"] == bob.id


def test_contacts_are_versioned(alice):
    body = {"contacts": envelope("more"), "version": 1}
    assert alice.put("/users/me/contacts", json=body).json() == {"contacts": envelope("more"), "version": 2}
    assert alice.get("/users/me/contacts").json()["version"] == 2
    assert alice.put("/users/me/contacts", json=body).status_code == 409


def test_changes_are_audited(alice, bob, db):
    credential = alice.create("credentials")
    share = alice.share(credential, bob).json()["id"]
    alice.delete(f"/shares/{share}")
    alice.delete(f"/credentials/{credential['id']}")
    logs = db.query(database.AuditLog).filter_by(user_id=alice.id).order_by(database.AuditLog.id)
    assert [log.action for log in logs][-4:] == [
        "CREDENTIAL_CREATED", "CREDENTIAL_SHARED", "SHARE_REMOVED", "CREDENTIAL_DELETED"]


@pytest.mark.parametrize("kind", TRASHABLE)
def test_trash_and_restore(alice, bob, kind):
    item = alice.create(kind)
    path = f"/{kind}/{item['id']}"
    assert item["deleted_at"] is None
    assert [bob.post(f"{path}/{move}").status_code for move in ("trash", "restore")] == [404, 404]

    trashed = alice.post(f"{path}/trash").json()
    assert trashed["deleted_at"] and trashed["version"] == 2
    assert alice.post(f"{path}/trash").json() == trashed
    assert alice.get(f"/{kind}").json() == [trashed]
    assert alice.put(path, json=update_body(kind, trashed)).status_code == 409

    restored = alice.post(f"{path}/restore").json()
    assert restored["deleted_at"] is None
    assert alice.put(path, json=update_body(kind, item)).status_code == 409
    assert alice.put(path, json=update_body(kind, restored)).status_code == 200


def test_recipient_loses_a_trashed_credential_until_it_is_restored(alice, bob, carol):
    credential = alice.create("credentials")
    alice.share(credential, bob)
    trashed = alice.post(f"/credentials/{credential['id']}/trash").json()
    assert bob.get("/shares").json()["received"] == []
    assert len(alice.get("/shares").json()["sent"]) == 1
    assert alice.share(trashed, carol).status_code == 409
    alice.post(f"/credentials/{credential['id']}/restore")
    assert len(bob.get("/shares").json()["received"]) == 1


def test_emptying_the_trash_touches_only_own_trashed_items(alice, bob):
    for user in (alice, bob):
        for kind in TRASHABLE:
            user.create(kind)
            user.post(f"/{kind}/{user.create(kind)['id']}/trash")
    assert alice.delete("/trash").status_code == 204
    for kind in TRASHABLE:
        assert [item["deleted_at"] for item in alice.get(f"/{kind}").json()] == [None]
        assert len(bob.get(f"/{kind}").json()) == 2


def test_old_trash_is_deleted_by_the_daily_cleanup(alice, db):
    kept, old = alice.create("credentials")["id"], alice.create("credentials")["id"]
    for item_id, days in ((kept, 29), (old, 31)):
        alice.post(f"/credentials/{item_id}/trash")
        db.get(database.Credential, uuid.UUID(item_id)).deleted_at = datetime.now(timezone.utc) - timedelta(days=days)
    db.commit()
    alice.create("credentials")
    maintenance.clean_up()
    remaining = [item["id"] for item in alice.get("/credentials").json()]
    assert len(remaining) == 2 and kept in remaining


def test_size_limit_counts_shared_copies(alice, bob, monkeypatch):
    monkeypatch.setattr(limits, "MAX_CREDENTIALS_BYTES", 1200)
    credential = alice.create("credentials")
    big = envelope("n", 1000)
    path = f"/credentials/{credential['id']}"
    assert alice.put(path, json=update_body("credentials", credential, secret=big)).status_code == 409
    body = {"id": str(uuid.uuid4()), "meta": envelope(), "secret": big}
    assert alice.post("/credentials", json=body).status_code == 409
    assert alice.post("/credentials/import", json={"items": [body]}).status_code == 409
    copy = share_copy(bob) | {"data": big, "credential_id": credential["id"], "credential_version": 1}
    assert alice.post("/shares", json=copy).status_code == 409
    assert alice.share(credential, bob).status_code == 201
    assert alice.get("/credentials").json() == [credential]
