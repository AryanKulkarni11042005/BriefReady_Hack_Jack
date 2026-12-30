import io

from pypdf import PdfReader
from pypdf.errors import FileNotDecryptedError, PyPdfError

from app.importers.common import ImportError, ImportResult, finalize_text
from app.models import ErrorCode, ImportSource


def extract_pdf(
    data: bytes,
    _filename: str | None = None,
    *,
    max_pages: int = 20,
) -> ImportResult:
    try:
        reader = PdfReader(io.BytesIO(data), strict=False)
    except FileNotDecryptedError as exc:
        raise ImportError(
            422,
            ErrorCode.PASSWORD_PROTECTED_PDF,
            "This PDF is password-protected. Please remove the password and upload it again.",
        ) from exc
    except (PyPdfError, ValueError, KeyError, IndexError, TypeError, OSError) as exc:
        raise ImportError(
            422,
            ErrorCode.CORRUPT_FILE,
            "This PDF appears to be damaged or unreadable.",
        ) from exc

    if reader.is_encrypted:
        try:
            unlocked = reader.decrypt("")
        except (PyPdfError, ValueError, TypeError, OSError) as exc:
            raise ImportError(
                422,
                ErrorCode.CORRUPT_FILE,
                "This PDF appears to be damaged or unreadable.",
            ) from exc
        if not unlocked:
            raise ImportError(
                422,
                ErrorCode.PASSWORD_PROTECTED_PDF,
                "This PDF is password-protected. Please remove the password and upload it again.",
            )

    try:
        page_count = len(reader.pages)
    except (PyPdfError, ValueError, KeyError, IndexError, TypeError, OSError) as exc:
        raise ImportError(
            422,
            ErrorCode.CORRUPT_FILE,
            "This PDF appears to be damaged or unreadable.",
        ) from exc

    if page_count == 0:
        raise ImportError(422, ErrorCode.CORRUPT_FILE, "This PDF contains no pages.")
    if page_count > max_pages:
        raise ImportError(
            422,
            ErrorCode.TOO_MANY_PAGES,
            f"This PDF has {page_count} pages, over the {max_pages}-page limit. Please upload only the relevant pages.",
        )

    texts: list[str] = []
    blank_pages = 0
    try:
        for page in reader.pages:
            page_text = (page.extract_text() or "").strip()
            if page_text:
                texts.append(page_text)
            else:
                blank_pages += 1
    except FileNotDecryptedError as exc:
        raise ImportError(
            422,
            ErrorCode.PASSWORD_PROTECTED_PDF,
            "This PDF is password-protected. Please remove the password and upload it again.",
        ) from exc
    except (PyPdfError, ValueError, KeyError, IndexError, TypeError, OSError) as exc:
        raise ImportError(
            422,
            ErrorCode.CORRUPT_FILE,
            "This PDF appears to be damaged or unreadable.",
        ) from exc

    if not texts:
        raise ImportError(
            422,
            ErrorCode.SCANNED_PDF,
            "This PDF has no selectable text. It may be scanned or image-only — please paste the text instead.",
        )

    warning = (
        "Some pages had no selectable text (such as scanned pages or images) and were skipped. Please check the original PDF."
        if blank_pages > 0
        else None
    )
    return finalize_text("\n\n".join(texts), ImportSource.PDF, warning=warning)
