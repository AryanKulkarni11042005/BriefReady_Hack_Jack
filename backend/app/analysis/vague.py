import re
from app.models import Item, ItemCategory, ItemStatus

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
)


def detect_vague_terms(original_message: str, items: list[Item]) -> tuple[list[str], list[Item]]:
    """Find vague words in original_message and add unclear items for unquoted ones."""
    found_terms: list[str] = []
    updated_items = list(items)
    existing_quotes_lower = [
        (item.quote or "").lower() for item in items if item.quote
    ]
    next_idx = len(updated_items) + 1

    for term in VAGUE_WORDS:
        pattern = re.compile(rf"\b{re.escape(term)}\b", re.IGNORECASE)
        match = pattern.search(original_message)
        if not match:
            continue

        found_terms.append(term.lower() if term != "ASAP" else "ASAP")
        matched_text = match.group(0)
        already_quoted = any(
            pattern.search(q) is not None for q in existing_quotes_lower
        )
        if not already_quoted:
            updated_items.append(
                Item(
                    id=f"i{next_idx}",
                    category=ItemCategory.OTHER,
                    text=f'Clarify "{matched_text}"',
                    status=ItemStatus.UNCLEAR,
                    quote=matched_text,
                    note="Vague term needs specific details",
                )
            )
            existing_quotes_lower.append(matched_text.lower())
            next_idx += 1

    return found_terms, updated_items
