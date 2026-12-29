import logging
from typing import Any

from google import genai
from google.genai import errors as genai_errors
from google.genai import types
from pydantic import BaseModel, field_validator

from app.analysis.prompt import SYSTEM_INSTRUCTION, build_user_content
from app.config import Settings
from app.models import Item, Question, _validate_questions

logger = logging.getLogger(__name__)


class AIBusyError(Exception):
    """Raised when Gemini quota or rate limit is reached."""


class AIFailedError(Exception):
    """Raised when Gemini fails or returns unusable output."""


class GeminiOutput(BaseModel):
    title: str
    items: list[Item]
    questions: list[Question]

    @field_validator("questions")
    @classmethod
    def check_questions(cls, questions: list[Question]) -> list[Question]:
        return _validate_questions(questions)


def _supports_low_temperature(model: str) -> bool:
    return model.lower().startswith(("gemini-1.5", "gemini-2.0", "gemini-2.5"))


def _is_rate_limit_error(exc: Exception) -> bool:
    if isinstance(exc, genai_errors.APIError):
        if getattr(exc, "code", None) in (429, 503):
            return True
        status = str(getattr(exc, "status", "")).upper()
        if "RESOURCE_EXHAUSTED" in status or "UNAVAILABLE" in status:
            return True
    msg = str(exc).lower()
    return any(
        token in msg
        for token in ("429", "resource_exhausted", "quota", "rate limit")
    )


def _parse_response(response: Any) -> GeminiOutput:
    parsed = getattr(response, "parsed", None)
    if parsed is not None:
        return GeminiOutput.model_validate(parsed)
    text = getattr(response, "text", None)
    if not isinstance(text, str) or not text.strip():
        raise ValueError("Empty response from Gemini")
    return GeminiOutput.model_validate_json(text)


def analyse_with_gemini(
    message: str,
    settings: Settings,
    client: Any | None = None,
) -> GeminiOutput:
    if not settings.gemini_model:
        raise AIFailedError("GEMINI_MODEL is not configured")

    if client is None:
        if not settings.gemini_api_key:
            raise AIFailedError("GEMINI_API_KEY is not configured")
        client = genai.Client(
            api_key=settings.gemini_api_key,
            http_options=types.HttpOptions(
                timeout=int(settings.gemini_timeout_seconds * 1000)
            ),
        )

    config_kwargs: dict[str, Any] = {
        "system_instruction": SYSTEM_INSTRUCTION,
        "response_mime_type": "application/json",
        "response_schema": GeminiOutput,
    }
    if _supports_low_temperature(settings.gemini_model):
        config_kwargs["temperature"] = 0.1

    config = types.GenerateContentConfig(**config_kwargs)
    contents = build_user_content(message)

    last_error: Exception | None = None
    for attempt in range(2):
        try:
            response = client.models.generate_content(
                model=settings.gemini_model,
                contents=contents,
                config=config,
            )
            return _parse_response(response)
        except Exception as exc:
            if _is_rate_limit_error(exc):
                raise AIBusyError(
                    "The AI service is busy. Please try again in a minute."
                ) from exc
            last_error = exc
            logger.warning(
                "Gemini attempt %d failed (%s)", attempt + 1, type(exc).__name__
            )

    raise AIFailedError("Could not analyse the message right now.") from last_error
