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


def _next_item_id(used_ids: set[str], start: int) -> tuple[str, int]:
    idx = start
    while f"i{idx}" in used_ids:
        idx += 1
    new_id = f"i{idx}"
    used_ids.add(new_id)
    return new_id, idx + 1


def detect_vague_terms(
    original_message: str, items: list[Item]
) -> tuple[list[str], list[Item]]:
    found_terms: list[str] = []
    updated_items = list(items)
    used_ids = {item.id for item in updated_items}
    existing_quotes = [item.quote for item in items if item.quote]
    next_idx = len(updated_items) + 1

    for term in VAGUE_WORDS:
        pattern = re.compile(rf"\b{re.escape(term)}\b", re.IGNORECASE)
        match = pattern.search(original_message)
        if not match:
            continue

        found_terms.append(term if term == "ASAP" else term.lower())
        matched_text = match.group(0)
        already_quoted = any(pattern.search(q) is not None for q in existing_quotes)
        if not already_quoted:
            new_id, next_idx = _next_item_id(used_ids, next_idx)
            updated_items.append(
                Item(
                    id=new_id,
                    category=ItemCategory.OTHER,
                    text=f'Clarify "{matched_text}"',
                    status=ItemStatus.UNCLEAR,
                    quote=matched_text,
                    note="Vague term needs specific details",
                )
            )
            existing_quotes.append(matched_text)

    return found_terms, updated_items
