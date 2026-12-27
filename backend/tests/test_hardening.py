"""One regression test for each hole found in the December 2026 audit."""
import time

import jwt
import pytest

from app import database, throttle
from app.config import PUBLISHED_SECRETS, get_settings

CREDENTIAL = {"title": "t", "url": "https://x.cz", "username": "u", "encrypted_data": "e", "encryption_iv": "i"}
SHARE = {"encrypted_sharing_key": "k", "encrypted_shared_data": "d", "sharing_iv": "i"}


def share(owner, recipient):
    credential = owner.post("/credentials/", json=CREDENTIAL).json()["id"]
    body = SHARE | {"credential_id": credential, "recipient_user_id": recipient.id}
    response = owner.post("/api/sharing/share", json=body)
    assert response.status_code == 200, response.text
    return credential, response.json()["id"]


@pytest.mark.parametrize("secret", sorted(PUBLISHED_SECRETS))
def test_token_signed_with_published_secret_is_rejected(client, alice, secret):
    token = jwt.encode({"sub": "alice", "roles": ["admin"], "exp": time.time() + 60}, secret, "HS256")
    assert client.get("/admin/users", headers={"Authorization": f"Bearer {token}"}).status_code == 401


def test_token_without_expiry_or_signature_is_rejected(client, alice):
    endless = jwt.encode({"sub": "alice"}, get_settings().secret_key, "HS256")
    unsigned = jwt.encode({"sub": "alice", "exp": time.time() + 60}, None, "none")
    for token in (endless, unsigned):
        assert client.get("/users/me", headers={"Authorization": f"Bearer {token}"}).status_code == 401


def test_revoked_admin_loses_access_immediately(alice, grant_admin, db):
    assert alice.get("/admin/users").status_code == 403
    role = grant_admin(alice)
    assert alice.get("/admin/users").status_code == 200
    user = db.get(database.User, alice.id)
    user.roles.remove(role)
    db.commit()
    assert alice.get("/admin/users").status_code == 403


def test_private_key_is_only_returned_to_its_owner(alice, bob, grant_admin):
    grant_admin(alice)
    assert "encrypted_private_key" not in alice.get("/admin/users").text
    assert bob.get("/users/me").json()["encrypted_private_key"] == "private-bob:iv"


def test_repeated_logins_are_slowed_down_only_for_that_address(client, alice, monkeypatch):
    monkeypatch.setattr(get_settings(), "client_ip_header", "X-Test-Ip")

    def login(password, ip):
        body = {"username": "alice", "login_password_hash": password}
        return client.post("/auth/login", json=body, headers={"X-Test-Ip": ip})

    codes = [login("wrong", "198.51.100.1").status_code for _ in range(30)]
    assert codes == [401] * 10 + [429] * 20
    blocked = login("hash-alice", "198.51.100.1")
    assert blocked.status_code == 429 and int(blocked.headers["Retry-After"]) > 0
    assert login("hash-alice", "198.51.100.2").status_code == 200


def test_successful_login_resets_the_counter(client, alice):
    for _ in range(3):
        for _ in range(8):
            client.post("/auth/login", json={"username": "alice", "login_password_hash": "wrong"})
        alice.login()


def test_registration_is_limited(client):
    codes = []
    for i in range(12):
        body = {"username": f"user{i}", "login_password_hash": "h", "login_salt": "s", "encryption_salt": "s",
                "public_key": "p", "encrypted_private_key": "k"}
        codes.append(client.post("/auth/register", json=body).status_code)
    assert codes == [200] * 10 + [429] * 2


def test_expired_window_starts_again(db):
    limit = throttle.Limit("test", 1, throttle.timedelta(seconds=-1))
    for _ in range(5):
        throttle.hit(db, limit, "x")


def test_ipv6_customers_are_counted_per_network(monkeypatch):
    monkeypatch.setattr(get_settings(), "client_ip_header", "X-Test-Ip")
    from starlette.requests import Request

    def ip(value):
        return throttle.client_ip(Request({"type": "http", "headers": [(b"x-test-ip", value)], "client": None}))

    assert ip(b"2001:db8::1") == ip(b"2001:db8::ffff") != ip(b"2001:db8:1::1")
    assert ip(b"garbage") == "unknown"


def test_salts_do_not_reveal_who_has_an_account(client, alice):
    known = client.get("/auth/salts", params={"username": "alice"})
    unknown = [client.get("/auth/salts", params={"username": "nobody"}).json() for _ in range(2)]
    other = client.get("/auth/salts", params={"username": "nobody2"}).json()
    assert known.status_code == 200
    assert unknown[0] == unknown[1] != other
    assert unknown[0]["login_salt"] != unknown[0]["encryption_salt"]


def test_failed_login_does_not_store_the_typed_name(client, db):
    client.post("/auth/login", json={"username": "MyS3cretPassword", "login_password_hash": "x"})
    log = db.query(database.AuditLog).filter_by(action="LOGIN_FAILED").one()
    assert log.details is None and log.user_id is None


@pytest.mark.parametrize("username", ["", "ab", "a" * 33, "with space", "háček", "a<b>c"])
def test_bad_usernames_are_refused(client, username):
    body = {"username": username, "login_password_hash": "h", "login_salt": "s", "encryption_salt": "s",
            "public_key": "p", "encrypted_private_key": "k"}
    assert client.post("/auth/register", json=body).status_code == 422


def test_user_search_needs_the_exact_name(alice, bob):
    def search(q):
        return alice.get("/api/sharing/users/search", params={"q": q}).json()

    assert search("%%") == search("bo") == search("alice") == []
    assert [user["username"] for user in search("Bob")] == ["bob"]


def test_removed_key_endpoint(alice):
    params = {"public_key": "x", "encrypted_private_key": "x"}
    assert alice.put("/users/keys", params=params).status_code in (404, 405)


@pytest.mark.parametrize("url", ["javascript:alert(1)", " javascript:alert(1)", "data:text/html,x"])
def test_script_urls_are_refused(alice, url):
    assert alice.post("/credentials/", json=CREDENTIAL | {"url": url}).status_code == 422


@pytest.mark.parametrize("query", ["limit=100000", "limit=0", "limit=-1", "skip=-1"])
@pytest.mark.parametrize("path", ["/credentials/", "/secure-notes/", "/api/sharing/received"])
def test_page_size_is_bounded(alice, path, query):
    assert alice.get(f"{path}?{query}").status_code == 422


def test_oversized_bodies_are_refused(alice):
    huge = b"x" * (2 * 1024 * 1024 + 1)
    assert alice.post("/credentials/", content=huge).status_code == 413
    chunked = (huge[i:i + 65536] for i in range(0, len(huge), 65536))
    assert alice.post("/credentials/", content=chunked).status_code == 413


def test_duplicate_category_is_a_conflict(alice, bob):
    codes = [user.post("/categories/", json={"name": "x"}).status_code for user in (alice, alice, bob)]
    assert codes == [200, 409, 200]


def test_paging_returns_every_row_once_after_edits(alice):
    ids = [alice.post("/credentials/", json=CREDENTIAL).json()["id"] for _ in range(12)]
    for index in (0, 5, 3):
        alice.put(f"/credentials/{ids[index]}", json={"title": "edited"})
    pages = [alice.get(f"/credentials/?skip={skip}&limit=5").json()["items"] for skip in (0, 5, 10)]
    assert sorted(item["id"] for page in pages for item in page) == ids


def test_sharing_is_audited(alice, bob, db):
    credential, _ = share(alice, bob)
    alice.put(f"/api/sharing/credential/{credential}/user/{bob.id}", json=SHARE)
    alice.delete(f"/api/sharing/credential/{credential}/user/{bob.id}")
    actions = [log.action for log in db.query(database.AuditLog).order_by(database.AuditLog.id)]
    assert actions[-3:] == ["CREDENTIAL_SHARED", "SHARE_UPDATED", "SHARE_REMOVED"]


def test_recipient_can_remove_a_share_but_strangers_cannot(alice, bob, carol):
    _, shared = share(alice, bob)
    assert carol.delete(f"/api/sharing/{shared}").status_code == 404
    assert bob.delete(f"/api/sharing/{shared}").status_code == 200
    assert bob.get("/api/sharing/received").json()["total"] == 0


def test_only_our_own_avatar_file_is_accepted(alice, bob):
    base = "https://res.cloudinary.com/demo/image/upload/v1/passowl/avatars"
    good = f"{base}/avatar_{alice.id}.webp"
    bad = ["https://evil.example/a.webp", f"{base}/avatar_{bob.id}.webp", f"{good}?x=1", good.replace("demo", "evil")]
    assert [alice.put("/users/me/avatar", json={"avatar_url": url}).status_code for url in bad] == [400] * 4
    assert alice.put("/users/me/avatar", json={"avatar_url": good}).json()["avatar_url"] == good


def test_cors_allows_only_configured_origins(client):
    allowed = client.get("/", headers={"Origin": "https://app.example"}).headers
    assert allowed["access-control-allow-origin"] == "https://app.example"
    assert "access-control-allow-credentials" not in allowed
    assert "access-control-allow-origin" not in client.get("/", headers={"Origin": "https://evil.example"}).headers


def test_other_users_data_is_unreachable(alice, bob):
    credential = alice.post("/credentials/", json=CREDENTIAL).json()["id"]
    path = f"/credentials/{credential}"
    assert [bob.get(path).status_code, bob.put(path, json={"title": "x"}).status_code,
            bob.delete(path).status_code] == [404, 404, 404]
