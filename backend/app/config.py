"""Application settings. The API refuses to start when a security setting is unsafe."""
import os
from functools import lru_cache
from typing import Annotated, Optional

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

MIN_SECRET_BYTES = 32
# Values that were published in this repository and must never be used.
PUBLISHED_SECRETS = {
    "your_super_secret_jwt_key_here_change_in_production",
    "your_very_secret_jwt_key_here",
}


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str
    secret_key: str
    allowed_origins: Annotated[list[str], NoDecode]
    access_token_expire_minutes: Annotated[int, Field(ge=5, le=60)] = 15
    audit_log_retention_days: Annotated[int, Field(ge=1)] = 90
    # From one address. Raise it when a whole class or office registers at once.
    registrations_per_hour: Annotated[int, Field(ge=1)] = 10
    cloudinary_cloud_name: Optional[str] = None
    # Render sets RENDER=true and sits behind Cloudflare, which overwrites this header.
    client_ip_header: Optional[str] = "CF-Connecting-IP" if os.getenv("RENDER") else None

    @field_validator("secret_key")
    @classmethod
    def _strong_secret(cls, value: str) -> str:
        if value in PUBLISHED_SECRETS:
            raise ValueError("SECRET_KEY is a published example value, generate your own")
        if len(value.encode()) < MIN_SECRET_BYTES:
            raise ValueError(f"SECRET_KEY must be at least {MIN_SECRET_BYTES} bytes long")
        return value

    @field_validator("allowed_origins", mode="before")
    @classmethod
    def _explicit_origins(cls, value):
        if isinstance(value, str):
            value = [origin.strip().rstrip("/") for origin in value.split(",") if origin.strip()]
        if not value or "*" in value:
            raise ValueError("ALLOWED_ORIGINS must list explicit origins")
        return value

    @field_validator("cloudinary_cloud_name", "client_ip_header")
    @classmethod
    def _blank_is_unset(cls, value: Optional[str]) -> Optional[str]:
        return value or None


@lru_cache
def get_settings() -> Settings:
    return Settings()
