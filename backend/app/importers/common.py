import re
from dataclasses import dataclass

from app.models import ErrorCode, ImportSource

MAX_TEXT_CHARS = 10_000


class ImportError(Exception):
    def __init__(self, status_code: int, code: ErrorCode, message: str) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message


@dataclass(frozen=True)
class ImportResult:
    text: str
    source: ImportSource
    warning: str | None = None


def normalize_text(raw: str) -> str:
    text = raw.replace("\r\n", "\n").replace("\r", "\n").replace("\u00a0", " ")
    lines = [line.rstrip() for line in text.split("\n")]
    normalized = "\n".join(lines).strip()
    return re.sub(r"\n{3,}", "\n\n", normalized)


def finalize_text(
    raw: str,
    source: ImportSource,
    warning: str | None = None,
    *,
    empty_code: ErrorCode = ErrorCode.EMPTY_FILE,
    empty_message: str = "This file contains no readable text.",
) -> ImportResult:
    text = normalize_text(raw)
    if not text:
        raise ImportError(400, empty_code, empty_message)
    if len(text) > MAX_TEXT_CHARS:
        raise ImportError(
            400,
            ErrorCode.MESSAGE_TOO_LONG,
            f"Extracted text is {len(text):,} characters, over the 10,000-character limit. Please shorten the file or paste the key part.",
        )
    return ImportResult(text=text, source=source, warning=warning)


def join_warnings(*parts: str | None) -> str | None:
    items = [part.strip() for part in parts if part and part.strip()]
    return " ".join(items) if items else None
