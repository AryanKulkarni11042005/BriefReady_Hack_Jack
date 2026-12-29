"""What every AI provider shares: the output shape and the two failure types."""

from pydantic import BaseModel, field_validator

from app.models import MAX_ANALYSIS_QUESTIONS, Item, Question, validate_questions


class AnalysisQuestion(Question):
    source_item_id: str  # the AI must always name the item


class AnalysisOutput(BaseModel):
    title: str
    items: list[Item]
    questions: list[AnalysisQuestion]

    @field_validator("questions")
    @classmethod
    def check_questions(
        cls, questions: list[AnalysisQuestion]
    ) -> list[AnalysisQuestion]:
        return validate_questions(questions, MAX_ANALYSIS_QUESTIONS)


class AIFailedError(Exception):
    """The provider failed or returned unusable output.

    `reason` is logged, so it must never contain the message or a key.
    """

    def __init__(self, reason: str, *, retry: bool = False, setup: bool = False) -> None:
        super().__init__(reason)
        self.reason = reason
        self.retry = retry
        self.setup = setup


class AIBusyError(AIFailedError):
    """The provider is overloaded or its quota is used up."""


def error_from_status(code: int | None) -> AIFailedError:
    if code == 429:
        return AIBusyError("429 quota or rate limit")
    if code == 503:
        return AIBusyError("503 overloaded", retry=True)
    if code in (408, 504):
        return AIFailedError("timeout", retry=True)
    if code is not None and 400 <= code < 500:
        return AIFailedError(f"{code} key, model or request rejected", setup=True)
    return AIFailedError(f"server error {code}")


def is_timeout(exc: Exception) -> bool:
    # The SDKs may use httpx or httpx2, whose timeout classes are unrelated.
    return any("Timeout" in cls.__name__ for cls in type(exc).__mro__)
