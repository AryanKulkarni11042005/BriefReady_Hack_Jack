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

_OGG_AUDIO = (b"OpusHead", b"\x01vorbis", b"\x7fFLAC")
_MP4_TRACK_RE = re.compile(rb"hdlr.{8}(soun|vide|pict)", re.DOTALL)
_MP4_VISUAL = {b"vide", b"pict"}
_MP3_KBPS_V1 = (32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320)
_MP3_KBPS_V2 = (8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160)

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


def _is_mp3_frame(data: bytes) -> bool:
    """True if a valid MPEG layer III frame is followed by another one."""
    if len(data) < 4 or data[0] != 0xFF or data[1] & 0xE6 != 0xE2:
        return False
    version, rate, bitrate = data[1] >> 3 & 3, data[2] >> 2 & 3, data[2] >> 4
    if version == 1 or rate == 3 or bitrate in (0, 15):
        return False
    is_v1 = version == 3
    kbps = (_MP3_KBPS_V1 if is_v1 else _MP3_KBPS_V2)[bitrate - 1]
    hz = (44100, 48000, 32000)[rate] // {3: 1, 2: 2, 0: 4}[version]
    size = (144 if is_v1 else 72) * kbps * 1000 // hz + (data[2] >> 1 & 1)
    return data[size : size + 1] == b"\xff" and data[size + 1 : size + 2] == data[1:2]


def audio_format(data: bytes) -> str | None:
    """The file ending that matches this audio, or None if it is not audio."""
    head = data[:4096]
    if head.startswith(b"OggS"):
        is_audio = any(codec in head for codec in _OGG_AUDIO)
        return "ogg" if is_audio and b"\x80theora" not in head else None
    if head.startswith(b"fLaC"):
        return "flac"
    if head[:4] == b"RIFF" and head[8:12] == b"WAVE":
        return "wav"
    if head.startswith(b"\x1a\x45\xdf\xa3"):
        is_video = b"V_VP" in head or b"V_AV1" in head
        return "webm" if b"webm" in head[:64] and not is_video else None
    if head[4:8] == b"ftyp":
        # Images (HEIC, AVIF) and videos share this start. Only audio has a
        # sound track and no other kind.
        tracks = set(_MP4_TRACK_RE.findall(data))
        return "m4a" if b"soun" in tracks and not tracks & _MP4_VISUAL else None
    if head.startswith(b"ID3") and head[3:4] in (b"\x02", b"\x03", b"\x04"):
        return "mp3"
    return "mp3" if _is_mp3_frame(data) else None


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

    if audio_format(data):
        return ImportSource.VOICE

    if _is_known_binary(data):
        raise _unsupported("Unsupported file type. Upload a voice note, or a .pdf, .txt, or .eml file.")

    if ext == ".pdf":
        raise _unsupported("This file does not appear to be a valid PDF.")

    if _has_utf16_bom(data):
        if ext == ".eml":
            raise _unsupported("This file does not appear to be a valid .eml email.")
        return ImportSource.TXT

    if b"\x00" in data:
        if looks_like_utf16_without_bom(data) is not None and ext in _ALLOWED_TEXT_EXTENSIONS:
            return ImportSource.TXT
        raise _unsupported("Unsupported binary file. Upload a voice note, or a .pdf, .txt, or .eml file.")

    header_count, has_strong = _count_email_headers(data)
    if ext == ".eml":
        if header_count >= 1:
            return ImportSource.EML
        raise _unsupported("This file does not appear to be a valid .eml email.")
    if header_count >= 2 and has_strong:
        return ImportSource.EML

    if ext not in _ALLOWED_TEXT_EXTENSIONS:
        raise _unsupported("Unsupported file type. Upload a voice note, or a .pdf, .txt, or .eml file.")

    return ImportSource.TXT
