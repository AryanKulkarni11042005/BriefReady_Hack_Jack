import json
import logging
from typing import Any
from google import genai
from google.genai import errors as genai_errors
from google.genai import types
from pydantic import BaseModel, Field, ValidationError

from app.analysis.prompt import SYSTEM_INSTRUCTION, build_user_content
from app.config import Settings
from app.models import Item, Question

logger = logging.getLogger(__name__)


class AIBusyError(Exception):
    """Raised when Gemini quota or rate limit is reached."""


class AIFailedError(Exception):
    """Raised when Gemini fails or returns unusable output."""


class GeminiAnalysis(BaseModel):
    title: str
    items: list[Item] = Field(default_factory=list)
    questions: list[Question] = Field(default_factory=list, max_length=8)


def _is_rate_limit_error(exc: Exception) -> bool:
    if isinstance(exc, genai_errors.APIError):
        if getattr(exc, "code", None) in (429, 503):
            return True
        status = str(getattr(exc, "status", "")).upper()
        if "RESOURCE_EXHAUSTED" in status:
            return True
    msg = str(exc).lower()
    return "429" in msg or "resource_exhausted" in msg or "quota" in msg or "rate limit" in msg


def _parse_response(response: Any) -> GeminiAnalysis:
    parsed = getattr(response, "parsed", None)
    if isinstance(parsed, GeminiAnalysis):
        return parsed
    if isinstance(parsed, dict):
        return GeminiAnalysis.model_validate(parsed)
    text = getattr(response, "text", None)
    if not text or not isinstance(text, str):
        raise ValueError("Empty response from Gemini")
    return GeminiAnalysis.model_validate_json(text)


def analyse_with_gemini(
    message: str,
    settings: Settings,
    client: Any | None = None,
) -> GeminiAnalysis:
    if client is None:
        if not settings.gemini_api_key:
            raise AIFailedError("GEMINI_API_KEY is not configured")
        client = genai.Client(
            api_key=settings.gemini_api_key,
            http_options=types.HttpOptions(
                timeout=int(settings.gemini_timeout_seconds * 1000)
            ),
        )

    config = types.GenerateContentConfig(
        system_instruction=SYSTEM_INSTRUCTION,
        response_mime_type="application/json",
        response_schema=GeminiAnalysis,
        temperature=0.1,
    )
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
                raise AIBusyError("The AI service is busy. Please try again in a minute.") from exc
            last_error = exc
            logger.warning("Gemini attempt %d failed (%s)", attempt + 1, type(exc).__name__)
            if not isinstance(exc, (ValidationError, json.JSONDecodeError, ValueError, genai_errors.APIError)):
                # Still retry once for transient client errors
                continue

    raise AIFailedError("Could not analyse the message right now.") from last_error
