from functools import lru_cache
from typing import Literal
from urllib.parse import urlsplit

from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Limits(BaseSettings):
    app_env: Literal["development", "test", "production"] = "development"
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,http://127.0.0.1:3000"
    requests_per_minute: int = Field(120, ge=1, le=10000)
    model_config = SettingsConfigDict(env_file=".env", extra="ignore", hide_input_in_errors=True)

    def check_origin(self, value):
        url = urlsplit(value)
        local = self.app_env != "production" and url.hostname in {"localhost", "127.0.0.1"}
        if (not url.hostname or "*" in value or url.username is not None or url.path
                or url.query or url.fragment or url.scheme not in ({"https", "http"} if local else {"https"})):
            raise ValueError("Invalid origin")

    @model_validator(mode="after")
    def validate_origins(self):
        for origin in self.cors_origins.split(","):
            self.check_origin(origin)
        return self


class Settings(Limits):
    supabase_url: str
    supabase_anon_key: str = Field(min_length=1, repr=False)
    supabase_service_role_key: str = Field(min_length=1, repr=False)
    gemini_api_key: str = Field("", repr=False)
    gemini_model: str = ""

    @model_validator(mode="after")
    def validate_keys(self):
        self.check_origin(self.supabase_url)
        if self.supabase_anon_key == self.supabase_service_role_key or self.supabase_anon_key.startswith("sb_secret_"):
            raise ValueError("Separate public and server keys required")
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()
