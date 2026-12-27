"""Tests run against a real PostgreSQL. Point TEST_DATABASE_URL at a throwaway database:
every table in it is emptied between tests."""
import os
import secrets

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
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import text  # noqa: E402

from app import database  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture(autouse=True)
def clean_database():
    names = ", ".join(table.name for table in database.Base.metadata.sorted_tables)
    with database.engine.begin() as connection:
        connection.execute(text(f"TRUNCATE {names} RESTART IDENTITY CASCADE"))


@pytest.fixture
def db():
    with database.SessionLocal() as session:
        yield session


@pytest.fixture
def client():
    return TestClient(app, raise_server_exceptions=False)


class Account:
    """A registered user with a logged-in client."""

    def __init__(self, client, username):
        self.client, self.username = client, username
        response = client.post("/auth/register", json={
            "username": username, "login_password_hash": f"hash-{username}", "login_salt": "ls",
            "encryption_salt": "es", "public_key": f"pk-{username}",
            "encrypted_private_key": f"private-{username}:iv",
        })
        assert response.status_code == 200, response.text
        self.id = response.json()["id"]
        self.login()

    def login(self):
        response = self.client.post("/auth/login", json={
            "username": self.username, "login_password_hash": f"hash-{self.username}"})
        assert response.status_code == 200, response.text
        self.headers = {"Authorization": f"Bearer {response.json()['access_token']}"}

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
        role = db.query(database.Role).filter_by(name="admin").first() or database.Role(name="admin")
        user = db.get(database.User, account.id)
        user.roles.append(role)
        db.commit()
        return role
    return grant
