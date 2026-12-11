"""Core application settings loaded from environment variables."""

from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

_BACKEND_ENV = str(Path(__file__).resolve().parents[2] / ".env")


class Settings(BaseSettings):
    """Typed runtime configuration for MindBridge AI."""

    model_config = SettingsConfigDict(
        env_file=(".env", _BACKEND_ENV),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = Field(default="MindBridge AI", alias="APP_NAME")
    environment: Literal["development", "test", "production"] = Field(
        default="development", alias="ENVIRONMENT"
    )
    log_level: str = Field(default="INFO", alias="LOG_LEVEL")
    cors_origins: str = Field(
        default="http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173",
        alias="CORS_ORIGINS",
    )

    # Database
    mongodb_uri: str = Field(default="", alias="MONGODB_URI")
    mongodb_db_name: str = Field(default="mindbridge_ai", alias="MONGODB_DB_NAME")
    mongodb_vector_index_name: str = Field(
        default="reminiscence_memory_vector_index",
        alias="MONGODB_VECTOR_INDEX_NAME",
    )

    # Security
    jwt_secret_key: str = Field(
        default="dev-only-insecure-jwt-secret-change-in-production-32bytes",
        alias="JWT_SECRET_KEY",
    )
    jwt_algorithm: str = Field(default="HS256", alias="JWT_ALGORITHM")
    jwt_access_token_expire_minutes: int = Field(
        default=120, alias="JWT_ACCESS_TOKEN_EXPIRE_MINUTES"
    )
    encryption_key: str = Field(
        default="dev-only-32-byte-aes256-gcm-key!",
        alias="ENCRYPTION_KEY",
    )

    # LLM & Embedding Providers
    llm_provider: Literal["gemini", "openai", "mock"] = Field(
        default="gemini", alias="LLM_PROVIDER"
    )
    gemini_api_key: str = Field(default="", alias="GEMINI_API_KEY")
    gemini_model: str = Field(default="gemini-2.5-flash", alias="GEMINI_MODEL")
    gemini_embedding_model: str = Field(
        default="models/gemini-embedding-001", alias="GEMINI_EMBEDDING_MODEL"
    )
    gemini_embedding_dimensions: int = Field(
        default=768, ge=128, le=3072, alias="GEMINI_EMBEDDING_DIMENSIONS"
    )
    openai_api_key: str = Field(default="", alias="OPENAI_API_KEY")
    openai_model: str = Field(default="gpt-4o-mini", alias="OPENAI_MODEL")
    openai_embedding_model: str = Field(
        default="text-embedding-3-small", alias="OPENAI_EMBEDDING_MODEL"
    )
    llm_timeout_seconds: int = Field(default=25, alias="LLM_TIMEOUT_SECONDS")
    llm_max_tokens: int = Field(default=700, alias="LLM_MAX_TOKENS")
    rag_top_k: int = Field(default=4, ge=1, le=10, alias="RAG_TOP_K")
    rag_similarity_threshold: float = Field(
        default=0.18, ge=0.0, le=1.0, alias="RAG_SIMILARITY_THRESHOLD"
    )

    # Rate limiting and brute-force protection
    pin_max_attempts: int = Field(default=5, alias="PIN_MAX_ATTEMPTS")
    pin_lockout_seconds: int = Field(default=300, alias="PIN_LOCKOUT_SECONDS")
    rate_limit_requests_per_minute: int = Field(
        default=120, alias="RATE_LIMIT_REQUESTS_PER_MINUTE"
    )

    # NER Multilingual & Voice Providers
    bhashini_api_key: str = Field(default="", alias="BHASHINI_API_KEY")
    bhashini_user_id: str = Field(default="", alias="BHASHINI_USER_ID")
    ai4bharat_api_key: str = Field(default="", alias="AI4BHARAT_API_KEY")

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def is_mongodb_configured(self) -> bool:
        return bool(self.mongodb_uri.strip())

    @property
    def active_llm_status(self) -> dict[str, str | bool]:
        if self.llm_provider == "gemini":
            configured = bool(self.gemini_api_key.strip())
            return {
                "requested_provider": "gemini",
                "configured": configured,
                "effective_provider": "gemini" if configured else "mock_dev_fallback",
                "model": self.gemini_model if configured else "local-mock-dev",
                "status": "configured" if configured else "provider-not-configured",
            }
        if self.llm_provider == "openai":
            configured = bool(self.openai_api_key.strip())
            return {
                "requested_provider": "openai",
                "configured": configured,
                "effective_provider": "openai" if configured else "mock_dev_fallback",
                "model": self.openai_model if configured else "local-mock-dev",
                "status": "configured" if configured else "provider-not-configured",
            }
        return {
            "requested_provider": "mock",
            "configured": False,
            "effective_provider": "mock_dev_fallback",
            "model": "local-mock-dev",
            "status": "provider-not-configured",
        }


@lru_cache
def get_settings() -> Settings:
    return Settings()
