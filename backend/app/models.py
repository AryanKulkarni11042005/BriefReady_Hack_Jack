from datetime import datetime
from enum import Enum
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


class ItemStatus(str, Enum):
    CONFIRMED = "confirmed"
    UNCLEAR = "unclear"
    MISSING = "missing"


class ItemCategory(str, Enum):
    DELIVERABLE = "deliverable"
    FEATURE = "feature"
    DESIGN = "design"
    CONTENT = "content"
    DEADLINE = "deadline"
    BUDGET = "budget"
    CONSTRAINT = "constraint"
    RESPONSIBILITY = "responsibility"
    OTHER = "other"


class ErrorCode(str, Enum):
    EMPTY_MESSAGE = "EMPTY_MESSAGE"
    MESSAGE_TOO_LONG = "MESSAGE_TOO_LONG"
    INVALID_REQUEST = "INVALID_REQUEST"
    NOT_FOUND = "NOT_FOUND"
    NO_REQUIREMENTS_FOUND = "NO_REQUIREMENTS_FOUND"
    RATE_LIMITED = "RATE_LIMITED"
    AI_FAILED = "AI_FAILED"
    AI_BUSY = "AI_BUSY"
    SERVER_ERROR = "SERVER_ERROR"
    FILE_TOO_LARGE = "FILE_TOO_LARGE"
    EMPTY_FILE = "EMPTY_FILE"
    UNSUPPORTED_FILE_TYPE = "UNSUPPORTED_FILE_TYPE"
    PASSWORD_PROTECTED_PDF = "PASSWORD_PROTECTED_PDF"
    SCANNED_PDF = "SCANNED_PDF"
    CORRUPT_FILE = "CORRUPT_FILE"
    TOO_MANY_PAGES = "TOO_MANY_PAGES"
    IMPORT_TIMEOUT = "IMPORT_TIMEOUT"
    NO_SPEECH = "NO_SPEECH"
    VOICE_UNAVAILABLE = "VOICE_UNAVAILABLE"
    UNAUTHORIZED = "UNAUTHORIZED"


class ImportSource(str, Enum):
    PDF = "pdf"
    TXT = "txt"
    EML = "eml"
    VOICE = "voice"


class ImportResponse(BaseModel):
    text: str
    source: ImportSource
    warning: str | None = None


class HealthResponse(BaseModel):
    status: Literal["ok"] = "ok"


class AnalyseRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    message: str = Field(min_length=1, max_length=10_000)


class Item(BaseModel):
    id: str
    category: ItemCategory
    text: str
    status: ItemStatus
    quote: str | None = None
    note: str | None = None

    @model_validator(mode="after")
    def check_quote_matches_status(self) -> "Item":
        if self.status in (ItemStatus.CONFIRMED, ItemStatus.UNCLEAR):
            if self.quote is None or not self.quote.strip():
                raise ValueError(
                    f"quote is required when status is '{self.status.value}'"
                )
        elif self.quote is not None:
            raise ValueError("quote must be null when status is 'missing'")
        return self


class BriefLine(BaseModel):
    text: str
    to_be_confirmed: bool
    source_item_id: str | None  # null: added by the user


class BriefSection(BaseModel):
    heading: str
    lines: list[BriefLine]


class Brief(BaseModel):
    sections: list[BriefSection]


class ChecklistItem(BaseModel):
    id: str
    text: str
    done: bool = False
    source_item_id: str | None  # null: added by the user


class Question(BaseModel):
    id: str
    priority: int = Field(ge=1)
    text: str
    source_item_id: str | None  # null: added by the user


class MailDraft(BaseModel):
    subject: str
    long: str
    short: str


MAX_ANALYSIS_QUESTIONS = 8
MAX_SAVED_QUESTIONS = 20  # leaves room for questions the user adds


def validate_questions(questions: list[Question], limit: int) -> list[Question]:
    if len(questions) > limit:
        raise ValueError(f"at most {limit} questions are allowed")
    priorities = [q.priority for q in questions]
    if len(priorities) != len(set(priorities)):
        raise ValueError("question priorities must be unique")
    return questions


class ProjectSummary(BaseModel):
    id: str
    title: str
    created_at: datetime
    updated_at: datetime


class Project(BaseModel):
    id: str | None = None
    saved: bool
    title: str
    original_message: str
    items: list[Item]
    vague_terms: list[str]
    brief: Brief
    checklist: list[ChecklistItem]
    questions: list[Question]
    mail_draft: MailDraft
    created_at: datetime
    updated_at: datetime

    @field_validator("questions")
    @classmethod
    def check_questions(cls, questions: list[Question]) -> list[Question]:
        return validate_questions(questions, MAX_SAVED_QUESTIONS)


class ProjectPatch(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str | None = None
    brief: Brief | None = None
    checklist: list[ChecklistItem] | None = None
    questions: list[Question] | None = None
    mail_draft: MailDraft | None = None

    @field_validator("questions")
    @classmethod
    def check_questions(cls, questions: list[Question] | None) -> list[Question] | None:
        if questions is None:
            return None
        return validate_questions(questions, MAX_SAVED_QUESTIONS)

    @model_validator(mode="after")
    def reject_null_values(self) -> "ProjectPatch":
        for name in self.model_fields_set:
            if getattr(self, name) is None:
                raise ValueError(f"{name} cannot be null")
        return self


class ErrorDetail(BaseModel):
    code: ErrorCode
    message: str


class ErrorResponse(BaseModel):
    error: ErrorDetail
