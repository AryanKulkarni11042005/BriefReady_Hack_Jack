from app.importers.common import ImportError, ImportResult, finalize_text
from app.importers.detect import looks_like_utf16_without_bom
from app.models import ErrorCode, ImportSource


def _has_binary_control_chars(text: str) -> bool:
    return any(ord(ch) < 32 and ch not in "\t\n\r\f\x0b" for ch in text)


def decode_text_bytes(data: bytes) -> str:
    if data.startswith((b"\xff\xfe", b"\xfe\xff")):
        try:
            text = data.decode("utf-16")
        except UnicodeDecodeError as exc:
            raise ImportError(
                422, ErrorCode.CORRUPT_FILE, "This text file could not be decoded."
            ) from exc
        if _has_binary_control_chars(text):
            raise ImportError(
                415,
                ErrorCode.UNSUPPORTED_FILE_TYPE,
                "This file does not appear to be plain text.",
            )
        return text

    utf16_endian = looks_like_utf16_without_bom(data)
    if utf16_endian is not None:
        try:
            text = data.decode(utf16_endian)
        except UnicodeDecodeError as exc:
            raise ImportError(
                422, ErrorCode.CORRUPT_FILE, "This text file could not be decoded."
            ) from exc
        if _has_binary_control_chars(text):
            raise ImportError(
                415,
                ErrorCode.UNSUPPORTED_FILE_TYPE,
                "This file does not appear to be plain text.",
            )
        return text

    for encoding in ("utf-8-sig", "cp1252"):
        try:
            text = data.decode(encoding)
        except UnicodeDecodeError:
            continue
        if _has_binary_control_chars(text):
            raise ImportError(
                415,
                ErrorCode.UNSUPPORTED_FILE_TYPE,
                "This file does not appear to be plain text.",
            )
        return text

    raise ImportError(
        422,
        ErrorCode.CORRUPT_FILE,
        "This text file could not be read. Save it as UTF-8, UTF-16, or Windows-1252 text.",
    )


def extract_txt(data: bytes, _filename: str | None = None) -> ImportResult:
    text = decode_text_bytes(data)
    return finalize_text(text, ImportSource.TXT)
