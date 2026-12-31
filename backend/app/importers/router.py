import asyncio
from collections.abc import Callable
from functools import partial
from typing import Any

from app.config import Settings
from app.importers.common import ImportError, ImportResult
from app.importers.detect import detect_source
from app.importers.eml import extract_eml
from app.importers.pdf import extract_pdf
from app.importers.txt import extract_txt
from app.importers.voice import extract_voice
from app.models import ErrorCode, ImportSource

ImporterFn = Callable[..., ImportResult]

# Single registry of supported file importers.
IMPORTERS: dict[ImportSource, ImporterFn] = {
    ImportSource.PDF: extract_pdf,
    ImportSource.TXT: extract_txt,
    ImportSource.EML: extract_eml,
    ImportSource.VOICE: extract_voice,
}


async def run_import_async(
    data: bytes,
    filename: str | None,
    timeout_seconds: float,
    *,
    settings: Settings,
    max_pdf_pages: int = 20,
    groq_client: Any | None = None,
) -> ImportResult:
    source = detect_source(data, filename)
    options: dict[str, Any] = {}
    if source is ImportSource.PDF:
        options = {"max_pages": max_pdf_pages}
    elif source is ImportSource.VOICE:
        options = {"settings": settings, "client": groq_client}
        timeout_seconds = settings.voice_timeout_seconds
    task = partial(IMPORTERS[source], data, filename, **options)
    try:
        return await asyncio.wait_for(asyncio.to_thread(task), timeout=timeout_seconds)
    except TimeoutError as exc:
        raise ImportError(
            504,
            ErrorCode.IMPORT_TIMEOUT,
            "Reading this file took too long. Please try a smaller file.",
        ) from exc
