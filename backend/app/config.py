from functools import lru_cache
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


BACKEND_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(BACKEND_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_env: str = "development"
    brand_name: str = "BeyondCampus"
    proof_issuer: str = "skillproof.beyondcampus.local"
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    supabase_url: str = ""
    supabase_anon_key: str = ""
    supabase_service_role_key: str = ""
    supabase_secret_key: str = ""
    auth_required: bool = False
    proof_signing_secret: str = "dev-beyondcampus-secret-change-in-prod"
    shortlist_cutoff: int = 75
    paste_flag_threshold: int = 40
    rate_limit_per_minute: int = 30
    sqlite_path: str = str(BACKEND_DIR / "data" / "beyondcampus.db")

    code_execution_provider: str = "judge0"
    sandbox_runner_url: str = ""
    sandbox_runner_token: str = ""
    sandbox_runner_timeout_seconds: float = 45.0
    judge0_base_url: str = ""
    judge0_api_key: str = ""
    judge0_api_host: str = ""
    judge0_auth_token: str = ""
    judge0_language_id: int = 71
    judge0_timeout_seconds: float = 15.0
    allow_local_python_exec: bool = False
    jobs_enabled: bool = False
    teachback_enabled: bool = False
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash-lite"

    @property
    def remote_engine(self) -> str:
        return self.code_execution_provider.strip().lower()

    @property
    def remote_configured(self) -> bool:
        if self.remote_engine == "vercel-sandbox":
            return bool(self.sandbox_runner_url.startswith("https://") and len(self.sandbox_runner_token) >= 32)
        return self.remote_engine == "judge0" and bool(self.judge0_base_url.strip())

    @property
    def production(self) -> bool:
        return self.app_env.lower() in {"production", "prod"}

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def effective_service_key(self) -> str:
        return (self.supabase_secret_key or self.supabase_service_role_key).strip()

    @property
    def auth_verification_key(self) -> str:
        return self.effective_service_key or self.supabase_anon_key.strip()

    @property
    def supabase_enabled(self) -> bool:
        return bool(self.supabase_url.strip() and self.effective_service_key)

    @property
    def supabase_auth_enabled(self) -> bool:
        return bool(self.supabase_url.strip() and self.auth_verification_key)


@lru_cache
def get_settings() -> Settings:
    return Settings()
