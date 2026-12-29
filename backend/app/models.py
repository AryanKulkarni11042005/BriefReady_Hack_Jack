from datetime import datetime
from enum import Enum
from pydantic import BaseModel, ConfigDict, Field, model_validator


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


class AnalyseRequest(BaseModel):
    message: str


class Item(BaseModel):
    id: str
    category: ItemCategory
    text: str
    status: ItemStatus
    quote: str | None = None
    note: str | None = None

    @model_validator(mode="after")
    def validate_quote_for_status(self) -> "Item":
        if self.status in (ItemStatus.CONFIRMED, ItemStatus.UNCLEAR):
            if not self.quote or not self.quote.strip():
                raise ValueError("quote is required when status is confirmed or unclear")
        elif self.status == ItemStatus.MISSING:
            if self.quote is not None:
                raise ValueError("quote must be null when status is missing")
        return self


class BriefLine(BaseModel):
    text: str
    to_be_confirmed: bool
    source_item_id: str


class BriefSection(BaseModel):
    heading: str
    lines: list[BriefLine]


class Brief(BaseModel):
    sections: list[BriefSection]


class ChecklistItem(BaseModel):
    id: str
    text: str
    done: bool = False
    source_item_id: str


class Question(BaseModel):
    id: str
    priority: int = Field(ge=1)
    text: str
    source_item_id: str


class MailDraft(BaseModel):
    subject: str
    long: str
    short: str


class Project(BaseModel):
    id: str | None = None
    saved: bool = False
    title: str
    original_message: str
    items: list[Item]
    vague_terms: list[str]
    brief: Brief
    checklist: list[ChecklistItem]
    questions: list[Question] = Field(max_length=8)
    mail_draft: MailDraft
    created_at: datetime | None = None
    updated_at: datetime | None = None


class ProjectPatch(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str | None = None
    brief: Brief | None = None
    checklist: list[ChecklistItem] | None = None
    questions: list[Question] | None = Field(default=None, max_length=8)
    mail_draft: MailDraft | None = None


class ErrorDetail(BaseModel):
    code: str
    message: str


class ErrorResponse(BaseModel):
    error: ErrorDetail


class HealthResponse(BaseModel):
    status: str = "ok"
