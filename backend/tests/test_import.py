import asyncio
import io
import json
import time
from email.message import EmailMessage

import pytest
from fastapi.testclient import TestClient
from pypdf import PdfWriter
from pypdf.generic import DecodedStreamObject, DictionaryObject, NameObject

from app.config import Settings
from app.importers import IMPORTERS
from app.main import UploadLimitMiddleware, create_app
from app.models import ImportSource
from tests.auth_helpers import make_test_verifier, mint_token


def _make_pdf_bytes(
    pages: list[str | None],
    *,
    password: str | None = None,
) -> bytes:
    writer = PdfWriter()
    for text in pages:
        page = writer.add_blank_page(width=612, height=792)
        if text is None:
            continue
        font = DictionaryObject({
            NameObject("/Type"): NameObject("/Font"),
            NameObject("/Subtype"): NameObject("/Type1"),
            NameObject("/BaseFont"): NameObject("/Helvetica"),
        })
        resources = DictionaryObject({
            NameObject("/Font"): DictionaryObject({NameObject("/F1"): font})
        })
        page[NameObject("/Resources")] = resources

        safe_lines = [
            line.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
            for line in text.splitlines()
        ]
        commands = ["BT", "/F1 12 Tf", "72 720 Td"]
        for i, line in enumerate(safe_lines):
            if i > 0:
                commands.append("0 -14 Td")
            commands.append(f"({line}) Tj")
        commands.append("ET")
        stream = DecodedStreamObject()
        stream.set_data("\n".join(commands).encode("latin-1"))
        page[NameObject("/Contents")] = writer._add_object(stream)

    if password is not None:
        writer.encrypt(password)

    buf = io.BytesIO()
    writer.write(buf)
    return buf.getvalue()


def _make_client(
    *,
    allowed_origins: list[str] | None = None,
    max_upload_bytes: int = 10 * 1024 * 1024,
    max_pdf_pages: int = 20,
    import_timeout_seconds: float = 10.0,
) -> TestClient:
    settings = Settings(
        gemini_api_key="test-key",
        gemini_model="gemini-2.5-flash",
        allowed_origins=allowed_origins or ["http://localhost:3000"],
        use_fake_db=True,
        max_upload_bytes=max_upload_bytes,
        max_pdf_pages=max_pdf_pages,
        import_timeout_seconds=import_timeout_seconds,
    )
    app = create_app(settings)
    app.state.token_verifier = make_test_verifier()
    app.state.gemini_client = _FailIfCalled()
    app.state.groq_client = _FailIfCalled()
    return TestClient(
        app,
        raise_server_exceptions=False,
        headers={"Authorization": f"Bearer {mint_token()}"},
    )


class _FailIfCalled:
    def __getattr__(self, name):
        raise AssertionError(f"/import must not call AI client ({name})")


def test_import_pdf_success_and_no_ai_call():
    pdf = _make_pdf_bytes(["Build a restaurant website with online ordering."])
    client = _make_client()

    res = client.post(
        "/import",
        files={"file": ("brief.pdf", pdf, "application/pdf")},
    )
    assert res.status_code == 200
    assert res.json() == {
        "text": "Build a restaurant website with online ordering.",
        "source": "pdf",
        "warning": None,
    }


def test_import_pdf_mixed_blank_page_adds_warning():
    pdf = _make_pdf_bytes(["Build a bakery site.", None])
    client = _make_client()

    res = client.post(
        "/import",
        files={"file": ("mixed.pdf", pdf, "application/pdf")},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["source"] == "pdf"
    assert "Build a bakery site." in data["text"]
    assert data["warning"] is not None
    assert "skipped" in data["warning"].lower()


def test_import_scanned_pdf():
    pdf = _make_pdf_bytes([None, None])
    client = _make_client()

    res = client.post(
        "/import",
        files={"file": ("scan.pdf", pdf, "application/pdf")},
    )
    assert res.status_code == 422
    assert res.json()["error"]["code"] == "SCANNED_PDF"


def test_import_password_protected_pdf():
    pdf = _make_pdf_bytes(["Secret brief."], password="mypassword")
    client = _make_client()

    res = client.post(
        "/import",
        files={"file": ("locked.pdf", pdf, "application/pdf")},
    )
    assert res.status_code == 422
    assert res.json()["error"]["code"] == "PASSWORD_PROTECTED_PDF"


def test_import_damaged_pdf():
    client = _make_client()
    res = client.post(
        "/import",
        files={"file": ("broken.pdf", b"%PDF-1.7\nnot a real pdf body", "application/pdf")},
    )
    assert res.status_code == 422
    assert res.json()["error"]["code"] == "CORRUPT_FILE"


def test_import_pdf_too_many_pages():
    pdf = _make_pdf_bytes([f"Page {i}" for i in range(1, 22)])
    client = _make_client()

    res = client.post(
        "/import",
        files={"file": ("long.pdf", pdf, "application/pdf")},
    )
    assert res.status_code == 422
    assert res.json()["error"]["code"] == "TOO_MANY_PAGES"


def test_import_pdf_over_10000_chars_not_truncated():
    chunk = "a" * 95
    page_text = "\n".join([chunk] * 30)
    pdf = _make_pdf_bytes([page_text] * 4)
    client = _make_client()

    res = client.post(
        "/import",
        files={"file": ("huge_text.pdf", pdf, "application/pdf")},
    )
    assert res.status_code == 400
    assert res.json()["error"]["code"] == "MESSAGE_TOO_LONG"


@pytest.mark.parametrize(
    ("encoding", "sample"),
    [
        ("utf-8", "Need a modern site.\nनमस्ते, मेरी दुकान के लिए वेबसाइट बनाइए।"),
        ("utf-8-sig", "माझ्या रेस्टॉरंटसाठी साधी वेबसाइट बनवा."),
        ("utf-16", "Build a site quickly.\nमराठी आणि हिंदी मजकूर."),
        ("utf-16-be", "Hindi UTF-16 BE: ऑनलाइन ऑर्डरिंग चाहिए।"),
    ],
)
def test_import_txt_unicode_hindi_marathi(encoding, sample):
    client = _make_client()
    data = sample.encode(encoding)
    if encoding == "utf-16-be":
        data = b"\xfe\xff" + data

    res = client.post(
        "/import",
        files={"file": ("client.txt", data, "text/plain")},
    )
    assert res.status_code == 200
    assert res.json() == {"text": sample, "source": "txt", "warning": None}


def test_import_txt_utf16_without_bom():
    sample = "Build a portfolio website for my studio."
    client = _make_client()
    data = sample.encode("utf-16-le")

    res = client.post(
        "/import",
        files={"file": ("studio.txt", data, "text/plain")},
    )
    assert res.status_code == 200
    assert res.json()["source"] == "txt"
    assert res.json()["text"] == sample


def test_import_txt_windows_1252():
    sample = "“Modern” café website — budget £2,000."
    client = _make_client()
    data = sample.encode("cp1252")

    res = client.post(
        "/import",
        files={"file": ("win.txt", data, "text/plain")},
    )
    assert res.status_code == 200
    assert res.json() == {"text": sample, "source": "txt", "warning": None}


def test_import_txt_over_10000_chars():
    client = _make_client()
    res = client.post(
        "/import",
        files={"file": ("long.txt", ("x" * 10_001).encode("utf-8"), "text/plain")},
    )
    assert res.status_code == 400
    assert res.json()["error"]["code"] == "MESSAGE_TOO_LONG"


def test_import_eml_plain_text_ignores_attachment_and_preserves_hindi():
    msg = EmailMessage()
    msg["From"] = "client@example.com"
    msg["To"] = "dev@example.com"
    msg["Subject"] = "Website requirement"
    body = "नमस्ते, मुझे ऑनलाइन ऑर्डर वेबसाइट चाहिए।"
    msg.set_content(body)
    msg.add_attachment(
        b"ATTACHMENT SECRET DO NOT INCLUDE",
        maintype="text",
        subtype="plain",
        filename="extra.txt",
    )

    client = _make_client()
    res = client.post(
        "/import",
        files={"file": ("mail.eml", msg.as_bytes(), "message/rfc822")},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["source"] == "eml"
    assert data["text"] == body
    assert data["warning"] is None
    assert "ATTACHMENT SECRET" not in data["text"]


def test_import_eml_html_only_strips_scripts_styles_and_links():
    msg = EmailMessage()
    msg["From"] = "client@example.com"
    msg["To"] = "dev@example.com"
    msg["Subject"] = "App scope"
    html = """
    <html>
      <head><style>body { color: red; }</style></head>
      <body>
        <script>alert("xss")</script>
        <p>Please build a booking app.</p>
        <p>See <a href="https://evil.example/track">our menu</a> and <a href="https://example.com">https://example.com</a>.</p>
      </body>
    </html>
    """
    msg.set_content(html, subtype="html")

    client = _make_client()
    res = client.post(
        "/import",
        files={"file": ("html.eml", msg.as_bytes(), "message/rfc822")},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["source"] == "eml"
    assert "Please build a booking app." in data["text"]
    assert "our menu" in data["text"]
    assert "alert" not in data["text"]
    assert "color: red" not in data["text"]
    assert "evil.example" not in data["text"]
    assert "https://example.com" not in data["text"]
    assert data["warning"] is not None


def test_import_eml_removes_trailing_quoted_reply_with_warning():
    msg = EmailMessage()
    msg["From"] = "client@example.com"
    msg["To"] = "dev@example.com"
    msg["Subject"] = "Re: Website"
    msg.set_content(
        "Please add online table booking.\n\n"
        "On Mon, Dec 29, 2026 at 10:00 AM Dev <dev@example.com> wrote:\n"
        "> Old quoted reply line 1\n"
        "> Old quoted reply line 2\n"
    )

    client = _make_client()
    res = client.post(
        "/import",
        files={"file": ("reply.eml", msg.as_bytes(), "message/rfc822")},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["text"] == "Please add online table booking."
    assert data["warning"] == "Removed quoted older replies."


def test_import_eml_keeps_quoted_only_message():
    msg = EmailMessage()
    msg["From"] = "client@example.com"
    msg["To"] = "dev@example.com"
    msg["Subject"] = "Fwd: Brief"
    msg.set_content("> Build a clinic website with appointment booking.")

    client = _make_client()
    res = client.post(
        "/import",
        files={"file": ("quoted_only.eml", msg.as_bytes(), "message/rfc822")},
    )
    assert res.status_code == 200
    assert "appointment booking" in res.json()["text"]
    assert res.json()["warning"] is None


def test_import_eml_prefers_plain_over_html():
    msg = EmailMessage()
    msg["From"] = "client@example.com"
    msg["To"] = "dev@example.com"
    msg["Subject"] = "Scope"
    msg.set_content("Plain text requirement.")
    msg.add_alternative("<p>HTML version ignored.</p>", subtype="html")

    client = _make_client()
    res = client.post(
        "/import",
        files={"file": ("both.eml", msg.as_bytes(), "message/rfc822")},
    )
    assert res.status_code == 200
    assert res.json()["text"] == "Plain text requirement."
    assert res.json()["warning"] is None


@pytest.mark.parametrize(
    ("filename", "content", "mime"),
    [
        ("fake.pdf", b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR", "application/pdf"),
        ("fake.txt", b"PK\x03\x04\x14\x00\x00\x00fakezip", "text/plain"),
        ("fake.eml", b"MZ\x90\x00binaryexe", "message/rfc822"),
        ("text_as_pdf.pdf", b"Just plain text pretending to be PDF.", "application/pdf"),
        ("text_as_eml.eml", b"Just plain text with no headers.", "message/rfc822"),
    ],
)
def test_import_rejects_wrong_type_with_renamed_extension(filename, content, mime):
    client = _make_client()
    res = client.post("/import", files={"file": (filename, content, mime)})
    assert res.status_code == 415
    assert res.json()["error"]["code"] == "UNSUPPORTED_FILE_TYPE"


def test_import_empty_and_invalid_requests():
    client = _make_client()

    empty = client.post("/import", files={"file": ("empty.txt", b"", "text/plain")})
    assert empty.status_code == 400
    assert empty.json()["error"]["code"] == "EMPTY_FILE"

    blank = client.post("/import", files={"file": ("blank.txt", b"   \n\t ", "text/plain")})
    assert blank.status_code == 400
    assert blank.json()["error"]["code"] == "EMPTY_FILE"

    no_file = client.post("/import")
    assert no_file.status_code == 400
    assert no_file.json()["error"]["code"] == "INVALID_REQUEST"

    two_files = client.post(
        "/import",
        files=[
            ("file", ("a.txt", b"hello", "text/plain")),
            ("file", ("b.txt", b"world", "text/plain")),
        ],
    )
    assert two_files.status_code == 400
    assert two_files.json()["error"]["code"] == "INVALID_REQUEST"


def test_import_file_too_large_and_cors():
    client = _make_client(allowed_origins=["https://briefready.example"])
    too_big = b"a" * (10 * 1024 * 1024 + 1)

    res = client.post(
        "/import",
        files={"file": ("big.txt", too_big, "text/plain")},
        headers={"Origin": "https://briefready.example"},
    )
    assert res.status_code == 413
    assert res.json()["error"]["code"] == "FILE_TOO_LARGE"
    assert res.headers.get("access-control-allow-origin") == "https://briefready.example"


def test_upload_limit_stops_streaming_early():
    chunks_read = 0
    sent_messages = []

    async def dummy_app(scope, receive, send):
        while True:
            msg = await receive()
            if not msg.get("more_body", False):
                break

    middleware = UploadLimitMiddleware(dummy_app, max_file_bytes=1000)

    async def fake_receive():
        nonlocal chunks_read
        chunks_read += 1
        return {
            "type": "http.request",
            "body": b"x" * 1024,
            "more_body": chunks_read < 200,
        }

    async def fake_send(message):
        sent_messages.append(message)

    scope = {"type": "http", "method": "POST", "path": "/import", "headers": []}
    asyncio.run(middleware(scope, fake_receive, fake_send))

    # Limit is 1000 + 64KB = 66,536 bytes; stops on chunk 65 instead of reading all 200.
    assert chunks_read < 70
    assert sent_messages[0]["status"] == 413
    body = json.loads(sent_messages[1]["body"])
    assert body["error"]["code"] == "FILE_TOO_LARGE"


def test_import_timeout(monkeypatch):
    def slow_txt(_data, _filename=None):
        time.sleep(0.3)
        raise AssertionError("should have timed out")

    monkeypatch.setitem(IMPORTERS, ImportSource.TXT, slow_txt)
    client = _make_client(import_timeout_seconds=0.05)

    res = client.post("/import", files={"file": ("slow.txt", b"hello", "text/plain")})
    assert res.status_code == 504
    assert res.json()["error"]["code"] == "IMPORT_TIMEOUT"


def test_import_rate_limit_and_no_content_logging(caplog):
    client = _make_client(allowed_origins=["https://briefready.example"])
    secret_phrase = "UNIQUE_CLIENT_CONFIDENTIAL_SENTENCE_9911"
    headers = {
        "Origin": "https://briefready.example",
        "True-Client-IP": "198.51.100.42",
    }

    with caplog.at_level("INFO"):
        for _ in range(10):
            res = client.post(
                "/import",
                files={"file": ("secret_brief.txt", secret_phrase.encode(), "text/plain")},
                headers=headers,
            )
            assert res.status_code == 200
        blocked = client.post(
            "/import",
            files={"file": ("secret_brief.txt", secret_phrase.encode(), "text/plain")},
            headers=headers,
        )

    assert blocked.status_code == 429
    assert blocked.json()["error"]["code"] == "RATE_LIMITED"
    assert blocked.headers.get("access-control-allow-origin") == "https://briefready.example"
    assert secret_phrase not in caplog.text
    assert "secret_brief.txt" not in caplog.text


def test_importers_registry_has_expected_sources():
    assert set(IMPORTERS) == {ImportSource.PDF, ImportSource.TXT, ImportSource.EML}
