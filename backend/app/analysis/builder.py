import re
from datetime import datetime, timezone

from app.models import (
    MAX_ANALYSIS_QUESTIONS,
    Brief,
    BriefLine,
    BriefSection,
    ChecklistItem,
    Item,
    ItemCategory,
    ItemStatus,
    MailDraft,
    Project,
    Question,
)

_CATEGORY_HEADINGS: tuple[tuple[ItemCategory, str], ...] = (
    (ItemCategory.DELIVERABLE, "Deliverables"),
    (ItemCategory.FEATURE, "Features"),
    (ItemCategory.DESIGN, "Design"),
    (ItemCategory.CONTENT, "Content"),
    (ItemCategory.DEADLINE, "Deadline"),
    (ItemCategory.BUDGET, "Budget"),
    (ItemCategory.CONSTRAINT, "Constraints"),
    (ItemCategory.RESPONSIBILITY, "Responsibilities"),
    (ItemCategory.OTHER, "Other"),
)

_TITLE_STOPWORDS = {
    "a",
    "an",
    "the",
    "for",
    "of",
    "and",
    "or",
    "to",
    "in",
    "on",
    "with",
    "my",
    "our",
    "your",
    "is",
    "are",
}


def _choose_title(ai_title: str, items: list[Item], original_message: str) -> str:
    words = re.findall(r"[^\W_]+", ai_title, flags=re.UNICODE)
    important = [w for w in words if w.lower() not in _TITLE_STOPWORDS]
    msg_lower = original_message.lower()
    if important and all(
        re.search(rf"\b{re.escape(w.lower())}\b", msg_lower) for w in important
    ):
        return ai_title.strip()

    for item in items:
        if (
            item.status == ItemStatus.CONFIRMED
            and item.category == ItemCategory.DELIVERABLE
        ):
            return item.text
    return "Untitled project"


def _build_mail_draft(questions: list[Question]) -> MailDraft:
    if not questions:
        return MailDraft(
            subject="Everything looks clear",
            long=(
                "Hi,\n\n"
                "Thanks for the details. Everything looks clear and I am ready to get started.\n\n"
                "Thank you"
            ),
            short="Hi! Everything looks clear and I am ready to get started.",
        )

    numbered = [f"{q.priority}. {q.text}" for q in questions]
    long_body = (
        "Hi,\n\n"
        "Thanks for the details. Before I start, could you confirm:\n"
        + "\n".join(numbered)
        + "\n\nThank you"
    )
    short_body = "Hi! Before I start: " + " ".join(numbered)
    return MailDraft(
        subject="A few questions before I start",
        long=long_body,
        short=short_body,
    )


def build_project(
    original_message: str,
    ai_title: str,
    items: list[Item],
    vague_terms: list[str],
    questions: list[Question],
) -> Project:
    id_map: dict[str, str] = {}
    renumbered_items: list[Item] = []
    for idx, item in enumerate(items, start=1):
        new_id = f"i{idx}"
        id_map[item.id] = new_id
        renumbered_items.append(item.model_copy(update={"id": new_id}))

    sorted_questions = sorted(questions, key=lambda q: q.priority)
    renumbered_questions: list[Question] = []
    for q in sorted_questions:
        if q.source_item_id not in id_map:
            continue
        idx = len(renumbered_questions) + 1
        renumbered_questions.append(
            Question(
                id=f"q{idx}",
                priority=idx,
                text=q.text,
                source_item_id=id_map[q.source_item_id],
            )
        )
        if len(renumbered_questions) == MAX_ANALYSIS_QUESTIONS:
            break

    sections: list[BriefSection] = []
    for category, heading in _CATEGORY_HEADINGS:
        cat_items = [item for item in renumbered_items if item.category == category]
        if not cat_items:
            continue
        lines = [
            BriefLine(
                text=(
                    item.text
                    if item.status == ItemStatus.CONFIRMED
                    else f"{item.text}: To be confirmed"
                ),
                to_be_confirmed=item.status != ItemStatus.CONFIRMED,
                source_item_id=item.id,
            )
            for item in cat_items
        ]
        sections.append(BriefSection(heading=heading, lines=lines))

    checklist: list[ChecklistItem] = []
    for item in renumbered_items:
        if item.status == ItemStatus.CONFIRMED and item.category in (
            ItemCategory.DELIVERABLE,
            ItemCategory.FEATURE,
        ):
            checklist.append(
                ChecklistItem(
                    id=f"c{len(checklist) + 1}",
                    text=item.text,
                    done=False,
                    source_item_id=item.id,
                )
            )

    now = datetime.now(timezone.utc)
    return Project(
        id=None,
        saved=False,
        title=_choose_title(ai_title, renumbered_items, original_message),
        original_message=original_message,
        items=renumbered_items,
        vague_terms=vague_terms,
        brief=Brief(sections=sections),
        checklist=checklist,
        questions=renumbered_questions,
        mail_draft=_build_mail_draft(renumbered_questions),
        created_at=now,
        updated_at=now,
    )
