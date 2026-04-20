"""
app/config.py — Centralised Environment Configuration
======================================================
Uses pydantic-settings to load and validate all environment
variables from .env at startup.  Every other module imports
`settings` from here — never reads os.environ directly.
"""

from pydantic_settings import BaseSettings
from typing import List


class Settings(BaseSettings):
    # ── App ───────────────────────────────────────────────────────────────
    APP_NAME: str = "Ludo AI"
    DEBUG: bool = False

    # ── Security ──────────────────────────────────────────────────────────
    SECRET_KEY: str = "CHANGE_ME_IN_PRODUCTION_USE_256_BIT_RANDOM_STRING"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7   # 7 days

    # ── Database ──────────────────────────────────────────────────────────
    DATABASE_URL: str = "sqlite:///./ludo.db"
    # For PostgreSQL: "postgresql://user:pass@localhost:5432/ludo_db"

    # ── Redis (optional, for matchmaking / caching) ───────────────────────
    REDIS_URL: str = "redis://localhost:6379"
    USE_REDIS: bool = False

    # ── CORS ──────────────────────────────────────────────────────────────
    ALLOWED_ORIGINS: List[str] = [
        "http://localhost:3000",
        "http://localhost:5173",    # Vite dev server
        "https://your-production-domain.com",
    ]

    # ── AI ────────────────────────────────────────────────────────────────
    # Maximum search depth for Minimax (higher = stronger but slower AI)
    AI_MAX_DEPTH: int = 4
    AI_TIME_LIMIT_SECONDS: float = 2.0

    class Config:
        env_file = ".env"
        case_sensitive = True


# Singleton — import this everywhere
settings = Settings()
