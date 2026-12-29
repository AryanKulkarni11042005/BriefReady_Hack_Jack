import logging

from app.models import Item, ItemStatus, Question

logger = logging.getLogger(__name__)

_QUOTE_TRANSLATION = str.maketrans({
    "\u2018": "'",
    "\u2019": "'",
    "\u201a": "'",
    "\u201b": "'",
    "\u2032": "'",
    "\u201c": '"',
    "\u201d": '"',
    "\u201e": '"',
    "\u201f": '"',
    "\u2033": '"',
})


def _normalize_with_spans(text: str) -> tuple[str, list[int], list[int]]:
    chars: list[str] = []
    starts: list[int] = []
    ends: list[int] = []
    i = 0
    n = len(text)
    while i < n:
        ch = text[i]
        if ch.isspace():
            if chars and chars[-1] != " ":
                span_start = i
                while i < n and text[i].isspace():
                    i += 1
                chars.append(" ")
                starts.append(span_start)
                ends.append(i)
            else:
                i += 1
            continue
        norm = ch.translate(_QUOTE_TRANSLATION).lower()
        for norm_ch in norm:
            chars.append(norm_ch)
            starts.append(i)
            ends.append(i + 1)
        i += 1
    return "".join(chars), starts, ends


def find_exact_quote(original_message: str, quote: str) -> str | None:
    norm_quote, _, _ = _normalize_with_spans(quote.strip())
    norm_quote = norm_quote.strip()
    if not norm_quote:
        return None

    norm_msg, starts, ends = _normalize_with_spans(original_message)
    idx = norm_msg.find(norm_quote)
    if idx == -1:
        return None

    orig_start = starts[idx]
    orig_end = ends[idx + len(norm_quote) - 1]
    return original_message[orig_start:orig_end]


def verify_quotes(
    original_message: str,
    items: list[Item],
    questions: list[Question],
) -> tuple[list[Item], list[Question]]:
    verified_items: list[Item] = []

    for item in items:
        if item.status == ItemStatus.MISSING:
            verified_items.append(item)
            continue

        exact = find_exact_quote(original_message, item.quote or "")
        if exact is None:
            logger.warning(
                "Removed item %s: quote not found in original message", item.id
            )
            continue

        verified_items.append(item.model_copy(update={"quote": exact}))

    open_item_ids = {
        item.id
        for item in verified_items
        if item.status in (ItemStatus.UNCLEAR, ItemStatus.MISSING)
    }
    kept_questions: list[Question] = []
    for question in questions:
        if question.source_item_id not in open_item_ids:
            logger.warning(
                "Removed question %s: source item %s is missing or confirmed",
                question.id,
                question.source_item_id,
            )
            continue
        kept_questions.append(question)

    return verified_items, kept_questions
