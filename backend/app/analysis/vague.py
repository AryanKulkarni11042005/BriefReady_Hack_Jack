import re

from app.models import (
    MAX_ANALYSIS_QUESTIONS,
    Item,
    ItemCategory,
    ItemStatus,
    Question,
)

VAGUE_WORDS: tuple[str, ...] = (
    "modern",
    "simple",
    "quickly",
    "ASAP",
    "soon",
    "user-friendly",
    "clean",
    "professional",
    "basic",
    "fresh",
    "nice",
    "better",
    "make it pop",
    "cool",
    "stylish",
    "sleek",
    "elegant",
    "attractive",
    "eye-catching",
    "catchy",
    "trendy",
    "classy",
    "fancy",
    "aesthetic",
)

# "Cool" as an answer, such as "Cool, thanks", and not as a wish.
_COOL_REPLY = re.compile(
    r"(?:^|[.!?\n])\s*cool(?=\s*(?:[.!?\n]|$|,?\s*(?:thanks|thank you|thx|ok|okay)\b))"
    r"|\bsounds cool\b|\bcool (?:with (?:you|me|us|that)|if)\b",
    re.IGNORECASE,
)

_TIME_WORDS = {"quickly", "ASAP", "soon"}

# Words that add nothing specific to a vague quote such as "a very modern look".
_FILLER = set(
    "a an the and or but very really quite so just with in it its is be should must "
    "i we want need like please make design style look looks looking feel s".split()
)

_CLEAR_DATE = re.compile(
    r"\d|\b(?:jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec|january|february|"
    r"(?:in|by|before|of) may|march|april|june|july|august|september|october|november|december|monday|tuesday|"
    r"wednesday|thursday|friday|saturday|sunday|today|tomorrow)\b",
    re.IGNORECASE,
)


def _pattern(term: str) -> re.Pattern[str]:
    return re.compile(rf"\b{re.escape(term)}\b", re.IGNORECASE)


def _terms_in(text: str) -> list[str]:
    return [term for term in VAGUE_WORDS if _pattern(term).search(text)]


def _is_only_vague(quote: str) -> bool:
    terms = _terms_in(quote)
    if not terms:
        return False
    for term in terms:
        quote = _pattern(term).sub(" ", quote)
    return all(word in _FILLER for word in re.findall(r"\w+", quote.lower()))


def _next_item_id(used_ids: set[str], start: int) -> tuple[str, int]:
    idx = start
    while f"i{idx}" in used_ids:
        idx += 1
    new_id = f"i{idx}"
    used_ids.add(new_id)
    return new_id, idx + 1


def _build_note(quote: str) -> str:
    terms = _terms_in(quote)
    if any(term in _TIME_WORDS for term in terms):
        return "No date given"
    if terms:
        return "Can mean different things, no example given"
    return "Needs more detail"


def _build_question(quote: str) -> str:
    terms = _terms_in(quote)
    if any(term in _TIME_WORDS for term in terms):
        return "By what date do you need this?"
    if terms:
        words = " and ".join(f'"{term}"' for term in terms)
        return f"What do you mean by {words}? An example you like would help."
    return f'Could you tell me more about "{quote}"?'


def _limit_questions(questions: list[Question], items: list[Item]) -> list[Question]:
    """Keep 8 at most, dropping the last questions about missing items first."""
    missing_ids = {item.id for item in items if item.status == ItemStatus.MISSING}
    kept = list(questions)
    while len(kept) > MAX_ANALYSIS_QUESTIONS:
        droppable = [q for q in kept if q.source_item_id in missing_ids] or kept
        kept.remove(droppable[-1])
    return [q.model_copy(update={"priority": n}) for n, q in enumerate(kept, start=1)]


def clarify_vague_items(
    original_message: str, items: list[Item], questions: list[Question]
) -> tuple[list[str], list[Item], list[Question]]:
    """Make sure no vague word is treated as a fact.

    Returns the vague words found, the corrected items and the final questions.
    """
    items = [
        item.model_copy(update={"status": ItemStatus.UNCLEAR, "note": None})
        if item.status == ItemStatus.CONFIRMED and _is_only_vague(item.quote or "")
        else item
        for item in items
    ]

    unclear_quotes = " | ".join(
        item.quote or "" for item in items if item.status == ItemStatus.UNCLEAR
    )
    has_clear_date = any(
        item.status == ItemStatus.CONFIRMED
        and item.category == ItemCategory.DEADLINE
        and _CLEAR_DATE.search(item.quote or "")
        for item in items
    )

    # Blanked out, so every other word keeps its place.
    message = _COOL_REPLY.sub(lambda m: " " * len(m.group()), original_message)
    found_terms = _terms_in(message)
    used_ids = {item.id for item in items}
    next_idx = len(items) + 1
    for term in found_terms:
        if _pattern(term).search(unclear_quotes):
            continue
        if term in _TIME_WORDS and has_clear_date:
            continue
        word = _pattern(term).search(message).group(0)
        new_id, next_idx = _next_item_id(used_ids, next_idx)
        items.append(
            Item(
                id=new_id,
                category=ItemCategory.OTHER,
                text=f'Meaning of "{word}"',
                status=ItemStatus.UNCLEAR,
                quote=word,
            )
        )

    # Every unclear item gets a note and a question, whoever created it.
    asked = {question.source_item_id for question in questions}
    dates: list[Question] = []
    others: list[Question] = []
    for i, item in enumerate(items):
        if item.status != ItemStatus.UNCLEAR:
            continue
        quote = item.quote or ""
        if not (item.note or "").strip():
            items[i] = item.model_copy(update={"note": _build_note(quote)})
        if item.id not in asked:
            text = _build_question(quote)
            question = Question(
                id=f"new-{item.id}", priority=1, text=text, source_item_id=item.id
            )
            is_date = any(term in _TIME_WORDS for term in _terms_in(quote))
            (dates if is_date else others).append(question)

    ordered = dates + sorted(questions, key=lambda q: q.priority) + others
    return found_terms, items, _limit_questions(ordered, items)
