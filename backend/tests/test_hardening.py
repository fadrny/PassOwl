"""One regression test for each hole found in the December 2026 audit."""
import time

import jwt
import pytest
from conftest import b64, envelope, registration

from app import auth, database, throttle
from app.config import PUBLISHED_SECRETS, get_settings


def bearer(token):
    return {"Authorization": f"Bearer {token}"}


def claims(account, **changes):
    now = int(time.time())
    return {"sub": str(account.id), "ver": 0, "auth_time": now, "iat": now, "exp": now + 60} | changes


@pytest.mark.parametrize("secret", sorted(PUBLISHED_SECRETS))
def test_token_signed_with_published_secret_is_rejected(client, alice, grant_admin, secret):
    grant_admin(alice)
    assert client.get("/admin/users", headers=bearer(jwt.encode(claims(alice), secret, "HS256"))).status_code == 401


def test_malformed_tokens_are_rejected(client, alice):
    secret = get_settings().secret_key
    assert client.get("/users/me", headers=bearer(jwt.encode(claims(alice), secret, "HS256"))).status_code == 200
    bad = [jwt.encode(claims(alice), None, "none"), jwt.encode(claims(alice, exp=1), secret, "HS256"),
           jwt.encode(claims(alice, ver=1), secret, "HS256"), jwt.encode(claims(alice, sub="99"), secret, "HS256"),
           jwt.encode(claims(alice), secret, "HS512")]
    for missing in ("exp", "sub", "ver", "auth_time"):
        payload = claims(alice)
        del payload[missing]
        bad.append(jwt.encode(payload, secret, "HS256"))
    assert [client.get("/users/me", headers=bearer(token)).status_code for token in bad] == [401] * len(bad)


def test_sessions_are_renewed_only_up_to_the_maximum(client, alice):
    def renew(age):
        token = jwt.encode(claims(alice, auth_time=int(time.time() - age)), get_settings().secret_key, "HS256")
        return client.post("/auth/renew", headers=bearer(token))

    assert 890 <= renew(0).json()["expires_in"] <= 900
    maximum = auth.MAX_SESSION.total_seconds()
    assert renew(maximum - 300).json()["expires_in"] <= 300
    assert renew(maximum + 1).status_code == 401


def test_logout_everywhere_revokes_old_tokens(alice):
    assert alice.post("/auth/logout-everywhere").status_code == 204
    assert alice.get("/users/me").status_code == 401
    alice.login()
    assert alice.get("/users/me").status_code == 200


def test_auth_key_is_not_stored(alice, db):
    """Before v2 a leaked database was enough to log in."""
    stored = db.get(database.User, alice.id).auth_hash
    assert stored.startswith("$argon2id$") and registration("alice")["auth_key"] not in stored
    assert alice.client.post("/auth/login", json={"username": "alice", "auth_key": stored}).status_code == 422


def test_secrets_are_only_returned_to_their_owner(alice, bob, grant_admin):
    grant_admin(alice)
    assert alice.session["keys"]["wrapped_vault_key"] == envelope("vault-alice")
    for response in (alice.get("/admin/users"), alice.get("/users/lookup", params={"username": "bob"})):
        assert response.status_code == 200
        assert not any(secret in response.text for secret in ("wrapped", "private", "kdf", "auth", "contacts"))


def test_kdf_params_do_not_reveal_who_has_an_account(client, alice):
    def params(name):
        return client.get("/auth/kdf", params={"username": name}).json()

    assert params("Alice") == {"kdf_salt": registration("alice")["kdf_salt"], "kdf_iterations": 600_000}
    assert params("nobody") == params("nobody") != params("nobody2")
    assert {len(params(name)["kdf_salt"]) for name in ("alice", "nobody")} == {24}


@pytest.mark.parametrize("changes", [
    {"kdf_iterations": 599_999}, {"kdf_salt": b64("s", 8)}, {"auth_key": "short"}, {"auth_key": b64("k", 31)},
    {"wrapped_vault_key": "plain"}, {"encryption_public_key": "%%%"}, {"contacts": None},
    *[{"username": name} for name in ("", "ab", "a" * 33, "with space", "háček", "a<b>c")],
])
def test_weak_or_malformed_registration_is_refused(client, changes):
    assert client.post("/auth/register", json=registration("dave") | changes).status_code == 422


def test_usernames_are_unique_and_case_insensitive(client, alice):
    assert client.post("/auth/register", json=registration("ALICE")).status_code == 409
    body = {"username": " Alice ", "auth_key": registration("alice")["auth_key"]}
    assert client.post("/auth/login", json=body).status_code == 200


def test_registration_is_limited(client):
    codes = [client.post("/auth/register", json=registration(f"user{i}")).status_code for i in range(12)]
    assert codes == [201] * 10 + [429] * 2


def test_revoked_admin_loses_access_immediately(alice, grant_admin, db):
    assert alice.get("/admin/users").status_code == 403
    role = grant_admin(alice)
    assert alice.get("/admin/users").status_code == 200
    user = db.get(database.User, alice.id)
    user.roles.remove(role)
    db.commit()
    assert alice.get("/admin/users").status_code == 403


def test_repeated_logins_are_slowed_down_only_for_that_address(client, alice, monkeypatch):
    monkeypatch.setattr(get_settings(), "client_ip_header", "X-Test-Ip")

    def login(password, ip):
        body = {"username": "alice", "auth_key": b64(password, 32)}
        return client.post("/auth/login", json=body, headers={"X-Test-Ip": ip})

    codes = [login("wrong", "198.51.100.1").status_code for _ in range(30)]
    assert codes == [401] * 10 + [429] * 20
    blocked = login("auth-alice", "198.51.100.1")
    assert blocked.status_code == 429 and int(blocked.headers["Retry-After"]) > 0
    assert login("auth-alice", "198.51.100.2").status_code == 200


def test_successful_login_resets_the_counter(client, alice):
    for _ in range(3):
        for _ in range(8):
            client.post("/auth/login", json={"username": "alice", "auth_key": b64("wrong", 32)})
        alice.login()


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


def test_failed_login_does_not_store_the_typed_name(client, db):
    client.post("/auth/login", json={"username": "MyS3cretPassword", "auth_key": b64("x", 32)})
    log = db.query(database.AuditLog).filter_by(action="LOGIN_FAILED").one()
    assert log.user_id is None


def test_oversized_bodies_are_refused(alice):
    huge = b"x" * (2 * 1024 * 1024 + 1)
    assert alice.post("/credentials", content=huge).status_code == 413
    chunked = (huge[i:i + 65536] for i in range(0, len(huge), 65536))
    assert alice.post("/credentials", content=chunked).status_code == 413


def test_avatar_is_encrypted_and_private(alice, bob):
    assert alice.get("/users/me/avatar").json() == {"avatar": None}
    for plain in ("data:image/jpeg;base64,/9j/4AAQ", "https://evil.example/a.webp", envelope(size=200_000)):
        assert alice.put("/users/me/avatar", json={"avatar": plain}).status_code == 422
    picture = envelope("picture", 100_000)
    assert alice.put("/users/me/avatar", json={"avatar": picture}).status_code == 204
    assert alice.get("/users/me/avatar").json() == {"avatar": picture}
    assert bob.get("/users/me/avatar").json() == {"avatar": None}
    assert picture not in bob.get("/users/lookup", params={"username": alice.username}).text
    assert alice.delete("/users/me/avatar").status_code == 204
    assert alice.get("/users/me/avatar").json() == {"avatar": None}


def test_cors_allows_only_configured_origins(client):
    allowed = client.get("/", headers={"Origin": "https://app.example"}).headers
    assert allowed["access-control-allow-origin"] == "https://app.example"
    assert "access-control-allow-credentials" not in allowed
    assert "access-control-allow-origin" not in client.get("/", headers={"Origin": "https://evil.example"}).headers


def test_audit_log_pages_do_not_overlap(alice, grant_admin):
    grant_admin(alice)
    for _ in range(5):
        alice.create("categories")
    first = alice.get("/admin/audit-logs?limit=4").json()
    second = alice.get(f"/admin/audit-logs?limit=4&before_id={first[-1]['id']}").json()
    ids = [log["id"] for log in first + second]
    assert ids == sorted(set(ids), reverse=True) and first[0]["username"] == "alice"
    assert [alice.get(f"/admin/users?limit={limit}").status_code for limit in (0, 201)] == [422, 422]
