from typing import Any

import httpx
from groq import APIStatusError, Groq
from pydantic import ValidationError

from app.analysis.common import (
    AIFailedError,
    AnalysisOutput,
    error_from_status,
    is_timeout,
)
from app.analysis.prompt import SYSTEM_INSTRUCTION, build_user_content
from app.config import Settings
from app.models import ItemCategory, ItemStatus


def _object(properties: dict[str, Any]) -> dict[str, Any]:
    # Strict mode: every field is required and no extra fields are allowed.
    return {
        "type": "object",
        "properties": properties,
        "required": list(properties),
        "additionalProperties": False,
    }


_TEXT = {"type": "string"}
_TEXT_OR_NULL = {"type": ["string", "null"]}

STRICT_SCHEMA = _object({
    "title": _TEXT,
    "items": {
        "type": "array",
        "items": _object({
            "id": _TEXT,
            "category": {"type": "string", "enum": [c.value for c in ItemCategory]},
            "text": _TEXT,
            "status": {"type": "string", "enum": [s.value for s in ItemStatus]},
            "quote": _TEXT_OR_NULL,
            "note": _TEXT_OR_NULL,
        }),
    },
    "questions": {
        "type": "array",
        "items": _object({
            "id": _TEXT,
            "priority": {"type": "integer"},
            "text": _TEXT,
            "source_item_id": _TEXT,
        }),
    },
})


def analyse_with_groq(
    message: str,
    settings: Settings,
    client: Any | None = None,
) -> AnalysisOutput:
    """Make one Groq call. provider.py decides what to do if it fails."""
    if client is None:
        client = Groq(
            api_key=settings.groq_api_key,
            timeout=httpx.Timeout(settings.groq_timeout_seconds, connect=3.0),
            max_retries=0,  # the SDK retries twice by default
        )
    try:
        response = client.chat.completions.create(
            model=settings.groq_model,
            messages=[
                {"role": "system", "content": SYSTEM_INSTRUCTION},
                {"role": "user", "content": build_user_content(message)},
            ],
            temperature=0.1,
            response_format={
                "type": "json_schema",
                "json_schema": {
                    "name": "analysis",
                    "strict": True,
                    "schema": STRICT_SCHEMA,
                },
            },
        )
        return AnalysisOutput.model_validate_json(
            response.choices[0].message.content or ""
        )
    except APIStatusError as exc:
        raise error_from_status(exc.status_code) from exc
    except ValidationError as exc:
        raise AIFailedError("invalid output") from exc
    except Exception as exc:
        if is_timeout(exc):
            raise AIFailedError("timeout", retry=True) from exc
        raise AIFailedError(type(exc).__name__) from exc
