import pytest
from pydantic import ValidationError

from app.config import PUBLISHED_SECRETS, Settings

GOOD = {"database_url": "postgresql://x", "secret_key": "k" * 32, "allowed_origins": "https://a.cz/, https://b.cz"}


def make(**changes):
    return Settings(_env_file=None, **(GOOD | changes))


def test_valid_settings():
    assert make().allowed_origins == ["https://a.cz", "https://b.cz"]


@pytest.mark.parametrize("secret", ["", "short", *PUBLISHED_SECRETS])
def test_weak_or_published_secret_is_refused(secret):
    with pytest.raises(ValidationError):
        make(secret_key=secret)


@pytest.mark.parametrize("origins", ["", "*", "https://a.cz,*"])
def test_wildcard_or_missing_origins_are_refused(origins):
    with pytest.raises(ValidationError):
        make(allowed_origins=origins)


@pytest.mark.parametrize("name", ["SECRET_KEY", "ALLOWED_ORIGINS", "DATABASE_URL"])
def test_missing_setting_is_refused(monkeypatch, name):
    monkeypatch.delenv(name)
    values = {key: value for key, value in GOOD.items() if key != name.lower()}
    with pytest.raises(ValidationError):
        Settings(_env_file=None, **values)
