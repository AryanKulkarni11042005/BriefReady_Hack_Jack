import re
from pathlib import Path

from app.importers.common import ImportError
from app.models import ErrorCode, ImportSource

_BINARY_SIGNATURES: tuple[bytes, ...] = (
    b"\x89PNG\r\n\x1a\n",
    b"\xff\xd8\xff",
    b"GIF87a",
    b"GIF89a",
    b"PK\x03\x04",
    b"PK\x05\x06",
    b"PK\x07\x08",
    b"Rar!\x1a\x07",
    b"7z\xbc\xaf\x27\x1c",
    b"\x1f\x8b",
    b"BZh",
    b"\xfd7zXZ\x00",
    b"MZ",
    b"\x7fELF",
    b"SQLite format 3\x00",
    b"OggS",
    b"fLaC",
    b"ID3",
    b"\x1a\x45\xdf\xa3",
    b"\x00\x00\xfe\xff",
    b"\xff\xfe\x00\x00",
)

_ALLOWED_TEXT_EXTENSIONS = {"", ".txt"}

_EMAIL_HEADER_RE = re.compile(r"^([A-Za-z][A-Za-z0-9-]*):[ \t]")
_EMAIL_HEADERS = {
    "from",
    "to",
    "cc",
    "bcc",
    "subject",
    "date",
    "mime-version",
    "message-id",
    "content-type",
    "reply-to",
    "return-path",
    "received",
    "delivered-to",
}
_STRONG_EMAIL_HEADERS = {
    "from",
    "to",
    "mime-version",
    "message-id",
    "received",
    "return-path",
}


def _unsupported(message: str) -> ImportError:
    return ImportError(415, ErrorCode.UNSUPPORTED_FILE_TYPE, message)


def _is_known_binary(data: bytes) -> bool:
    if any(data.startswith(sig) for sig in _BINARY_SIGNATURES):
        return True
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] in (b"WAVE", b"WEBP", b"AVI "):
        return True
    if len(data) >= 12 and data[4:8] == b"ftyp":
        return True
    return False


def _has_utf16_bom(data: bytes) -> bool:
    return data.startswith((b"\xff\xfe", b"\xfe\xff")) and not data.startswith(b"\xff\xfe\x00\x00")


def looks_like_utf16_without_bom(data: bytes) -> str | None:
    if len(data) < 4 or len(data) % 2 != 0:
        return None
    sample = data[:512]
    even_nulls = sum(1 for i in range(0, len(sample), 2) if sample[i] == 0)
    odd_nulls = sum(1 for i in range(1, len(sample), 2) if sample[i] == 0)
    pairs = len(sample) // 2
    if odd_nulls >= pairs * 0.4 and even_nulls == 0:
        return "utf-16-le"
    if even_nulls >= pairs * 0.4 and odd_nulls == 0:
        return "utf-16-be"
    return None


def _count_email_headers(data: bytes) -> tuple[int, bool]:
    preview = data[:8192].decode("latin-1", errors="ignore")
    preview = preview.replace("\r\n", "\n").replace("\r", "\n")
    header_block = preview.split("\n\n", 1)[0]
    found: set[str] = set()
    for line in header_block.split("\n"):
        if not line:
            break
        if line[0] in (" ", "\t"):
            continue
        match = _EMAIL_HEADER_RE.match(line)
        if not match:
            break
        name = match.group(1).lower()
        if name in _EMAIL_HEADERS:
            found.add(name)
    return len(found), bool(found & _STRONG_EMAIL_HEADERS)


def detect_source(data: bytes, filename: str | None) -> ImportSource:
    if not data:
        raise ImportError(400, ErrorCode.EMPTY_FILE, "The uploaded file is empty.")

    ext = Path(filename or "").suffix.lower()

    if b"%PDF-" in data[:1024]:
        return ImportSource.PDF

    if _is_known_binary(data):
        raise _unsupported("Unsupported file type. Upload a .pdf, .txt, or .eml file.")

    if ext == ".pdf":
        raise _unsupported("This file does not appear to be a valid PDF.")

    if _has_utf16_bom(data):
        if ext == ".eml":
            raise _unsupported("This file does not appear to be a valid .eml email.")
        return ImportSource.TXT

    if b"\x00" in data:
        if looks_like_utf16_without_bom(data) is not None and ext in _ALLOWED_TEXT_EXTENSIONS:
            return ImportSource.TXT
        raise _unsupported("Unsupported binary file. Upload a .pdf, .txt, or .eml file.")

    header_count, has_strong = _count_email_headers(data)
    if ext == ".eml":
        if header_count >= 1:
            return ImportSource.EML
        raise _unsupported("This file does not appear to be a valid .eml email.")
    if header_count >= 2 and has_strong:
        return ImportSource.EML

    if ext not in _ALLOWED_TEXT_EXTENSIONS:
        raise _unsupported("Unsupported file type. Upload a .pdf, .txt, or .eml file.")

    return ImportSource.TXT
