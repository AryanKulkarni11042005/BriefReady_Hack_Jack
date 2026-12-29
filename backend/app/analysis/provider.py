"""Chooses who answers: Gemini first, Groq as the backup."""

import logging
import time
from collections.abc import Callable
from typing import Any, NamedTuple

from app.analysis.common import AIBusyError, AIFailedError, AnalysisOutput
from app.analysis.gemini import analyse_with_gemini
from app.analysis.groq import analyse_with_groq
from app.analysis.quotes import verify_quotes
from app.config import Settings
from app.models import Item, ItemStatus, Question

# Uvicorn shows INFO only for its own loggers.
logger = logging.getLogger("uvicorn.error")

_RETRY_PAUSE_SECONDS = 1.0


class Analysis(NamedTuple):
    title: str
    items: list[Item]
    questions: list[Question]


def _has_evidence(items: list[Item]) -> bool:
    return any(item.status != ItemStatus.MISSING for item in items)


def _ask(call: Callable[[], AnalysisOutput], message: str) -> Analysis:
    """Every provider's answer goes through here, so both get the same checks."""
    output = call()
    if not _has_evidence(output.items):
        # Nothing in the text was a requirement. A valid answer, not a failure.
        return Analysis(output.title, [], [])

    items, questions = verify_quotes(message, output.items, output.questions)
    if not _has_evidence(items):
        raise AIFailedError("only invented quotes")
    return Analysis(output.title, items, questions)


def _log_failure(provider: str, exc: AIFailedError) -> None:
    if exc.setup:
        logger.error("%s setup error: %s", provider, exc.reason)
    else:
        logger.warning("%s failed: %s", provider, exc.reason)


def analyse(
    message: str,
    settings: Settings,
    gemini_client: Any | None = None,
    groq_client: Any | None = None,
) -> Analysis:
    """Return the checked analysis. No items means the text isn't a request."""

    def ask_gemini() -> Analysis:
        result = _ask(
            lambda: analyse_with_gemini(message, settings, gemini_client), message
        )
        logger.info("Analysis answered by Gemini")
        return result

    try:
        return ask_gemini()
    except AIFailedError as exc:
        _log_failure("Gemini", exc)
        gemini_error = exc

    # Without a backup, unusable output is also worth one more try.
    unusable = not (gemini_error.setup or isinstance(gemini_error, AIBusyError))
    if gemini_error.retry or (unusable and not settings.groq_enabled):
        time.sleep(_RETRY_PAUSE_SECONDS)
        try:
            return ask_gemini()
        except AIFailedError as exc:
            _log_failure("Gemini retry", exc)
            gemini_error = exc

    if not settings.groq_enabled:
        raise gemini_error

    logger.warning("Switching to Groq: Gemini %s", gemini_error.reason)
    try:
        result = _ask(
            lambda: analyse_with_groq(message, settings, groq_client), message
        )
    except AIFailedError as groq_error:
        _log_failure("Groq", groq_error)
        if isinstance(gemini_error, AIBusyError) and isinstance(groq_error, AIBusyError):
            raise
        raise AIFailedError("both providers failed") from groq_error
    logger.info("Analysis answered by Groq")
    return result
