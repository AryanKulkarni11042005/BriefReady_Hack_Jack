import asyncio
from collections.abc import Callable
from functools import partial

from app.importers.common import ImportError, ImportResult
from app.importers.detect import detect_source
from app.importers.eml import extract_eml
from app.importers.pdf import extract_pdf
from app.importers.txt import extract_txt
from app.models import ErrorCode, ImportSource

ImporterFn = Callable[[bytes, str | None], ImportResult]

# Single registry of supported file importers. Add voice notes here later.
IMPORTERS: dict[ImportSource, ImporterFn] = {
    ImportSource.PDF: extract_pdf,
    ImportSource.TXT: extract_txt,
    ImportSource.EML: extract_eml,
}


def import_file(
    data: bytes,
    filename: str | None = None,
    *,
    max_pdf_pages: int = 20,
) -> ImportResult:
    source = detect_source(data, filename)
    handler = IMPORTERS.get(source)
    if handler is None:
        raise ImportError(
            415,
            ErrorCode.UNSUPPORTED_FILE_TYPE,
            "Unsupported file type. Upload a .pdf, .txt, or .eml file.",
        )
    if handler is extract_pdf:
        return extract_pdf(data, filename, max_pages=max_pdf_pages)
    return handler(data, filename)


async def run_import_async(
    data: bytes,
    filename: str | None,
    timeout_seconds: float,
    *,
    max_pdf_pages: int = 20,
) -> ImportResult:
    task = partial(import_file, data, filename, max_pdf_pages=max_pdf_pages)
    try:
        return await asyncio.wait_for(asyncio.to_thread(task), timeout=timeout_seconds)
    except TimeoutError as exc:
        raise ImportError(
            504,
            ErrorCode.IMPORT_TIMEOUT,
            "Reading this file took too long. Please try a smaller file.",
        ) from exc
