"""Tests run against a real PostgreSQL. Point TEST_DATABASE_URL at a throwaway database:
every table in it is emptied between tests."""
import base64
import os
import secrets
import uuid
from pathlib import Path

TEST_DATABASE_URL = os.environ.get(
    "TEST_DATABASE_URL", "postgresql://postgres:postgres@localhost:5433/passowl_test"
)
if "test" not in TEST_DATABASE_URL.rsplit("/", 1)[-1]:
    raise RuntimeError("Refusing to run: the test database name must contain 'test'")

os.environ["DATABASE_URL"] = TEST_DATABASE_URL
os.environ["SECRET_KEY"] = secrets.token_urlsafe(48)
os.environ["ALLOWED_ORIGINS"] = "https://app.example"
os.environ["CLOUDINARY_CLOUD_NAME"] = "demo"

import pytest  # noqa: E402
from alembic import command  # noqa: E402
from alembic.config import Config  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import text  # noqa: E402

from app import database  # noqa: E402
from app.main import app  # noqa: E402

ALEMBIC = Config(Path(__file__).parents[1] / "alembic.ini")


@pytest.fixture(scope="session", autouse=True)
def schema():
    with database.engine.begin() as connection:
        connection.execute(text("DROP SCHEMA public CASCADE"))
        connection.execute(text("CREATE SCHEMA public"))
    command.upgrade(ALEMBIC, "head")


@pytest.fixture(autouse=True)
def clean_database(schema):
    names = ", ".join(table.name for table in database.Base.metadata.sorted_tables if table.name != "roles")
    with database.engine.begin() as connection:
        connection.execute(text(f"TRUNCATE {names} RESTART IDENTITY CASCADE"))


@pytest.fixture
def db():
    with database.SessionLocal() as session:
        yield session


@pytest.fixture
def client():
    return TestClient(app, raise_server_exceptions=False)


def b64(seed: str, size: int) -> str:
    """Fixed bytes of the right size. The server only stores them, it cannot read them."""
    return base64.b64encode((seed.encode() * size)[:size]).decode()


def envelope(content: str = "x", size: int = 64) -> str:
    return f"v2.{b64('iv', 12)}.{b64(content, size)}"


def registration(username: str, **changes) -> dict:
    return {
        "username": username, "auth_key": b64(f"auth-{username}", 32), "kdf_salt": b64(f"salt-{username}", 16),
        "kdf_iterations": 600_000, "wrapped_vault_key": envelope(f"vault-{username}"),
        "encryption_public_key": b64(f"rsa-{username}", 422), "signing_public_key": b64(f"ec-{username}", 91),
        "encrypted_private_keys": envelope(f"private-{username}"), "contacts": envelope("contacts"),
    } | changes


class Account:
    """A registered user with a logged-in client."""

    def __init__(self, client, username):
        self.client, self.username = client, username
        response = client.post("/auth/register", json=registration(username))
        assert response.status_code == 201, response.text
        self.id = response.json()["id"]
        self.login()

    def login(self):
        body = {"username": self.username, "auth_key": b64(f"auth-{self.username}", 32)}
        response = self.client.post("/auth/login", json=body)
        assert response.status_code == 200, response.text
        self.session = response.json()
        self.headers = {"Authorization": f"Bearer {self.session['access_token']}"}

    def request(self, method, path, **kwargs):
        return self.client.request(method, path, headers=self.headers, **kwargs)

    def get(self, path, **kwargs):
        return self.request("GET", path, **kwargs)

    def post(self, path, **kwargs):
        return self.request("POST", path, **kwargs)

    def put(self, path, **kwargs):
        return self.request("PUT", path, **kwargs)

    def delete(self, path, **kwargs):
        return self.request("DELETE", path, **kwargs)

    def create(self, kind, **changes):
        content = {"meta": envelope("m"), "secret": envelope("s")} if kind == "credentials" else {"data": envelope("d")}
        response = self.post(f"/{kind}", json={"id": str(uuid.uuid4())} | content | changes)
        assert response.status_code == 201, response.text
        return response.json()

    def share(self, credential, recipient):
        body = share_copy(recipient) | {"credential_id": credential["id"], "credential_version": credential["version"]}
        return self.post("/shares", json=body)


def share_copy(recipient, content="copy") -> dict:
    return {"recipient_user_id": recipient.id, "encrypted_key": b64("k", 384), "data": envelope(content),
            "signature": b64("s", 64)}


@pytest.fixture
def alice(client):
    return Account(client, "alice")


@pytest.fixture
def bob(client):
    return Account(client, "bob")


@pytest.fixture
def carol(client):
    return Account(client, "carol")


@pytest.fixture
def grant_admin(db):
    def grant(account):
        role = db.query(database.Role).filter_by(name="admin").one()
        user = db.get(database.User, account.id)
        user.roles.append(role)
        db.commit()
        return role
    return grant
