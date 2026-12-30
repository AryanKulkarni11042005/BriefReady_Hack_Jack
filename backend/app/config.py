import logging
import os
from dataclasses import dataclass, field
from pathlib import Path

from dotenv import load_dotenv

_BACKEND_DIR = Path(__file__).resolve().parent.parent
_ROOT_DIR = _BACKEND_DIR.parent
load_dotenv(_BACKEND_DIR / ".env", override=False)
load_dotenv(_ROOT_DIR / ".env", override=False)

logger = logging.getLogger(__name__)


def _read_use_fake_db() -> bool:
    value = os.getenv("USE_FAKE_DB", "").strip().lower()
    if value in {"1", "true", "yes", "on"}:
        return True
    if value in {"0", "false", "no", "off"}:
        return False
    raise RuntimeError("USE_FAKE_DB must be set to true or false.")


def _parse_origins(value: str | None) -> list[str]:
    if not value:
        return ["http://localhost:3000"]
    return [origin.strip() for origin in value.split(",") if origin.strip()]


@dataclass(frozen=True)
class Settings:
    gemini_api_key: str = field(
        default_factory=lambda: os.getenv("GEMINI_API_KEY", "").strip()
    )
    gemini_model: str = field(
        default_factory=lambda: os.getenv("GEMINI_MODEL", "").strip()
    )
    groq_api_key: str = field(
        default_factory=lambda: os.getenv("GROQ_API_KEY", "").strip()
    )
    groq_model: str = field(default_factory=lambda: os.getenv("GROQ_MODEL", "").strip())
    groq_stt_model: str = field(
        default_factory=lambda: os.getenv("GROQ_STT_MODEL", "").strip()
    )
    supabase_url: str = field(
        default_factory=lambda: os.getenv("SUPABASE_URL", "").strip()
    )
    allowed_origins: list[str] = field(
        default_factory=lambda: _parse_origins(os.getenv("ALLOWED_ORIGINS"))
    )
    use_fake_db: bool = field(default_factory=_read_use_fake_db)
    # Worst case: Gemini 13 + 1 pause + Gemini 13 + Groq 12 = 39 seconds.
    gemini_timeout_seconds: float = 13.0
    groq_timeout_seconds: float = 12.0
    rate_limit_per_minute: int = 10
    max_upload_bytes: int = 10 * 1024 * 1024
    max_pdf_pages: int = 20
    import_timeout_seconds: float = 10.0
    voice_timeout_seconds: float = 40.0

    @property
    def groq_enabled(self) -> bool:
        return bool(self.groq_api_key and self.groq_model)

    @property
    def voice_enabled(self) -> bool:
        return bool(self.groq_api_key and self.groq_stt_model)


def get_settings() -> Settings:
    settings = Settings()
    if not settings.use_fake_db:
        missing = [
            name
            for name in ("SUPABASE_URL", "SUPABASE_SECRET_KEY")
            if not os.getenv(name, "").strip()
        ]
        if missing:
            raise RuntimeError(
                f"USE_FAKE_DB is false, but these are not set: {', '.join(missing)}"
            )
    if not settings.groq_enabled:
        logger.warning(
            "GROQ_API_KEY or GROQ_MODEL is not set: Gemini has no backup"
        )
    return settings
