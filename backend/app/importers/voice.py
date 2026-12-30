import logging
import time
from typing import Any

import httpx
from groq import APIConnectionError, APIStatusError, Groq

from app.analysis.common import (
    AIBusyError,
    AIFailedError,
    error_from_status,
    is_timeout,
)
from app.config import Settings
from app.importers.common import ImportError, ImportResult, finalize_text
from app.importers.detect import audio_format
from app.models import ErrorCode, ImportSource

logger = logging.getLogger("uvicorn.error")

VOICE_WARNING = (
    "Check this text before you analyse it. Voice notes can be misheard."
)
_FIRST_TRY_SHARE = 0.6
_RETRY_PAUSE_SECONDS = 1.0
_MIN_RETRY_SECONDS = 5.0


def _transcribe(client: Any, settings: Settings, file: tuple, timeout: float) -> Any:
    try:
        return client.audio.transcriptions.create(
            file=file,
            model=settings.groq_stt_model,
            response_format="verbose_json",
            temperature=0,
            timeout=httpx.Timeout(timeout, connect=3.0),
        )
    except APIStatusError as exc:
        raise error_from_status(exc.status_code) from exc
    except Exception as exc:
        reason = "timeout" if is_timeout(exc) else type(exc).__name__
        retry = isinstance(exc, APIConnectionError) or reason == "timeout"
        raise AIFailedError(reason, retry=retry) from exc


def _transcribe_with_retry(client: Any, settings: Settings, file: tuple) -> Any:
    # Finishes just before the import's own limit, so no call is left running.
    limit = settings.voice_timeout_seconds * 0.95
    start = time.monotonic()
    try:
        return _transcribe(client, settings, file, limit * _FIRST_TRY_SHARE)
    except AIFailedError as exc:
        logger.warning("Voice note failed: %s", exc.reason)
        remaining = limit - (time.monotonic() - start) - _RETRY_PAUSE_SECONDS
        if not exc.retry or remaining < _MIN_RETRY_SECONDS:
            raise
    time.sleep(_RETRY_PAUSE_SECONDS)
    return _transcribe(client, settings, file, remaining)


def _is_speech(segment: Any) -> bool:
    """Whisper invents a few words, such as "Thank you.", for silence or noise.

    Groq reports no_speech_prob as 0 even for pure silence, so the best sign is
    very little text for the time it covers.
    """
    get = segment.get if isinstance(segment, dict) else vars(segment).get
    letters = sum(ch.isalpha() or ch.isdigit() for ch in get("text") or "")
    seconds = (get("end") or 0) - (get("start") or 0)
    if letters == 0 or (seconds >= 3 and letters / seconds < 1):
        return False
    return not (
        (get("no_speech_prob") or 0) > 0.6 and (get("avg_logprob") or 0) < -1
    )


def _spoken_text(transcription: Any) -> str:
    # All or nothing: a real short answer after a long pause looks invented too.
    segments = getattr(transcription, "segments", None) or []
    return transcription.text if any(map(_is_speech, segments)) else ""


def extract_voice(
    data: bytes,
    _filename: str | None = None,
    *,
    settings: Settings,
    client: Any | None = None,
) -> ImportResult:
    if not settings.voice_enabled:
        raise ImportError(
            503,
            ErrorCode.VOICE_UNAVAILABLE,
            "Voice notes are not available right now. Please paste the text instead.",
        )
    client = client or Groq(api_key=settings.groq_api_key, max_retries=0)
    # Groq decides by the name's ending and does not accept .opus.
    file = (f"voice.{audio_format(data)}", data)
    try:
        transcription = _transcribe_with_retry(client, settings, file)
    except AIBusyError as exc:
        raise ImportError(
            503,
            ErrorCode.AI_BUSY,
            "The AI service is busy. Please try again in a minute.",
        ) from exc
    except AIFailedError as exc:
        if exc.reason == "timeout":
            raise ImportError(
                504,
                ErrorCode.IMPORT_TIMEOUT,
                "Reading this voice note took too long. Please try a shorter one.",
            ) from exc
        raise ImportError(
            502,
            ErrorCode.AI_FAILED,
            "The AI service could not read this voice note. Please try again.",
        ) from exc

    return finalize_text(
        _spoken_text(transcription),
        ImportSource.VOICE,
        warning=VOICE_WARNING,
        empty_code=ErrorCode.NO_SPEECH,
        empty_message="No clear speech was found in this voice note.",
    )
