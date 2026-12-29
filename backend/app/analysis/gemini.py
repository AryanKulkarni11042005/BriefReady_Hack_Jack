from typing import Any

from google import genai
from google.genai import errors as genai_errors
from google.genai import types

from app.analysis.common import (
    AIFailedError,
    AnalysisOutput,
    error_from_status,
    is_timeout,
)
from app.analysis.prompt import SYSTEM_INSTRUCTION, build_user_content
from app.config import Settings


def _supports_low_temperature(model: str) -> bool:
    return model.lower().startswith(("gemini-1.5", "gemini-2.0", "gemini-2.5"))


def _parse_response(response: Any) -> AnalysisOutput:
    parsed = getattr(response, "parsed", None)
    if parsed is not None:
        return AnalysisOutput.model_validate(parsed)
    text = getattr(response, "text", None)
    if not isinstance(text, str) or not text.strip():
        raise ValueError("Empty response from Gemini")
    return AnalysisOutput.model_validate_json(text)


def analyse_with_gemini(
    message: str,
    settings: Settings,
    client: Any | None = None,
) -> AnalysisOutput:
    """Make one Gemini call. provider.py decides what to do if it fails."""
    if not settings.gemini_model:
        raise AIFailedError("GEMINI_MODEL is not set", setup=True)

    if client is None:
        if not settings.gemini_api_key:
            raise AIFailedError("GEMINI_API_KEY is not set", setup=True)
        client = genai.Client(
            api_key=settings.gemini_api_key,
            # No retry_options, so the SDK makes a single attempt.
            http_options=types.HttpOptions(
                timeout=int(settings.gemini_timeout_seconds * 1000)
            ),
        )

    config_kwargs: dict[str, Any] = {
        "system_instruction": SYSTEM_INSTRUCTION,
        "response_mime_type": "application/json",
        "response_schema": AnalysisOutput,
    }
    if _supports_low_temperature(settings.gemini_model):
        config_kwargs["temperature"] = 0.1

    config = types.GenerateContentConfig(**config_kwargs)
    try:
        response = client.models.generate_content(
            model=settings.gemini_model,
            contents=build_user_content(message),
            config=config,
        )
        return _parse_response(response)
    except genai_errors.APIError as exc:
        raise error_from_status(exc.code) from exc
    except ValueError as exc:  # includes Pydantic's ValidationError
        raise AIFailedError("invalid output") from exc
    except Exception as exc:
        if is_timeout(exc):
            raise AIFailedError("timeout", retry=True) from exc
        raise AIFailedError(type(exc).__name__) from exc
