import email
import email.policy
import re
from html.parser import HTMLParser

from app.importers.common import ImportError, ImportResult, finalize_text, join_warnings
from app.models import ErrorCode, ImportSource

_SKIP_TAGS = {"script", "style", "noscript", "head", "title", "svg"}
_BLOCK_TAGS = {
    "p",
    "div",
    "br",
    "li",
    "tr",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "blockquote",
}
_URL_ONLY_RE = re.compile(r"^https?://\S+$", re.IGNORECASE)
_WROTE_RE = re.compile(r"^on .+ wrote:\s*$", re.IGNORECASE)
_DIVIDER_RE = re.compile(
    r"^(?:-{3,}\s*original message\s*-{3,}|_{10,})\s*$", re.IGNORECASE
)


class _HTMLToText(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self._parts: list[str] = []
        self._skip_depth = 0
        self._in_link = False

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        t = tag.lower()
        if t in _SKIP_TAGS:
            self._skip_depth += 1
            return
        if self._skip_depth > 0:
            return
        if t == "a":
            self._in_link = True
        elif t in _BLOCK_TAGS:
            self._parts.append("\n")

    def handle_endtag(self, tag: str) -> None:
        t = tag.lower()
        if t in _SKIP_TAGS and self._skip_depth > 0:
            self._skip_depth -= 1
            return
        if self._skip_depth > 0:
            return
        if t == "a":
            self._in_link = False
        elif t in _BLOCK_TAGS:
            self._parts.append("\n")

    def handle_data(self, data: str) -> None:
        if self._skip_depth > 0:
            return
        if self._in_link and _URL_ONLY_RE.match(data.strip()):
            return
        self._parts.append(data)

    def get_text(self) -> str:
        return "".join(self._parts)


def _html_to_text(html: str) -> str:
    parser = _HTMLToText()
    parser.feed(html)
    parser.close()
    return parser.get_text()


def _strip_quoted_replies(text: str) -> tuple[str, bool]:
    lines = text.replace("\r\n", "\n").replace("\r", "\n").split("\n")

    # Case 1: explicit Outlook/Gmail divider followed by older message.
    for idx, line in enumerate(lines):
        if _DIVIDER_RE.match(line.strip()):
            before = "\n".join(lines[:idx]).strip()
            if before:
                return before, True
            break

    # Case 2: trailing block of '>' quoted lines (with optional "On ... wrote:").
    end = len(lines)
    while end > 0 and not lines[end - 1].strip():
        end -= 1

    q_start = end
    while q_start > 0:
        stripped = lines[q_start - 1].lstrip()
        if stripped.startswith(">") or (not stripped and q_start < end):
            q_start -= 1
        else:
            break

    while q_start < end and not lines[q_start].strip():
        q_start += 1

    if q_start < end and lines[q_start].lstrip().startswith(">"):
        cut = q_start
        while cut > 0 and not lines[cut - 1].strip():
            cut -= 1

        if cut > 0 and _WROTE_RE.match(lines[cut - 1].strip()):
            cut -= 1
        elif (
            cut >= 2
            and _WROTE_RE.match(f"{lines[cut - 2].strip()} {lines[cut - 1].strip()}")
        ):
            cut -= 2

        before = "\n".join(lines[:cut]).strip()
        if before:
            return before, True

    return text, False


def _read_part_text(part) -> str:
    try:
        content = part.get_content()
        if isinstance(content, bytes):
            charset = part.get_content_charset() or "utf-8"
            return content.decode(charset, errors="replace")
        return str(content)
    except (LookupError, UnicodeDecodeError, ValueError) as exc:
        raise ImportError(
            422, ErrorCode.CORRUPT_FILE, "This email file appears to be damaged."
        ) from exc


def _find_body_part(message, content_type: str):
    for part in message.walk():
        if part.is_multipart():
            continue
        if part.get_content_disposition() == "attachment" or part.get_filename():
            continue
        if part.get_content_type() == content_type:
            return part
    return None


def extract_eml(data: bytes, _filename: str | None = None) -> ImportResult:
    try:
        message = email.message_from_bytes(data, policy=email.policy.default)
    except (ValueError, LookupError, TypeError) as exc:
        raise ImportError(
            422, ErrorCode.CORRUPT_FILE, "This email file appears to be damaged."
        ) from exc

    plain_part = _find_body_part(message, "text/plain")
    html_warning: str | None = None
    if plain_part is not None:
        raw_text = _read_part_text(plain_part)
    else:
        html_part = _find_body_part(message, "text/html")
        if html_part is None:
            raise ImportError(
                400, ErrorCode.EMPTY_FILE, "This email has no readable message body."
            )
        raw_text = _html_to_text(_read_part_text(html_part))
        html_warning = "Converted from HTML email."

    cleaned, stripped_quotes = _strip_quoted_replies(raw_text)
    quote_warning = "Removed quoted older replies." if stripped_quotes else None
    return finalize_text(
        cleaned,
        ImportSource.EML,
        warning=join_warnings(html_warning, quote_warning),
        empty_message="This email has no readable message body.",
    )
