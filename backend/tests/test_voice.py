import time
from types import SimpleNamespace

import httpx
import pytest
from fastapi.testclient import TestClient
from groq import APIConnectionError, APIStatusError, APITimeoutError

from app.config import Settings
from app.importers import voice
from app.main import create_app
from tests.auth_helpers import make_test_verifier, mint_token
from tests.test_import import _FailIfCalled, _make_pdf_bytes

SPEECH = "मला website पाहिजे, budget thoda kam hai. Finish it by March."
REQUEST = httpx.Request("POST", "https://groq.test")


def _mp4(brand: bytes, *tracks: bytes) -> bytes:
    boxes = b"".join(b"\x00\x00\x00\x21hdlr" + b"\x00" * 8 + t for t in tracks)
    return b"\x00\x00\x00\x18ftyp" + brand + b"\x00" * 12 + boxes


OGG = b"OggS\x00\x02" + b"\x00" * 22 + b"OpusHead\x01\x01"
MP3_FRAME = b"\xff\xfb\x90\x00" + b"\x00" * 413  # 128 kbps, 44.1 kHz
AUDIO = {
    "note.ogg": (OGG, "ogg"),
    "PTT-20261230-WA0001.opus": (OGG, "ogg"),
    "note.mp3": (b"ID3\x04\x00" + b"\x00" * 20, "mp3"),
    "plain.mp3": (MP3_FRAME * 2, "mp3"),
    "note.m4a": (_mp4(b"M4A ", b"soun"), "m4a"),
    "android.m4a": (_mp4(b"mp42", b"soun"), "m4a"),
    "note.wav": (b"RIFF\x24\x00\x00\x00WAVEfmt ", "wav"),
    "note.webm": (b"\x1a\x45\xdf\xa3\x01\x42\x82\x84webm..A_OPUS", "webm"),
    "note.flac": (b"fLaC\x00\x00\x00\x22", "flac"),
}


def _segment(text, end, no_speech_prob=0.0, avg_logprob=-0.2):
    return {
        "text": text,
        "start": 0,
        "end": end,
        "no_speech_prob": no_speech_prob,
        "avg_logprob": avg_logprob,
    }


def _heard(*segments):
    return SimpleNamespace(text=" ".join(s["text"] for s in segments), segments=list(segments))


class _FakeGroq:
    """Gives its answers in order. Exceptions are raised."""

    def __init__(self, *answers):
        self.answers = list(answers)
        self.calls = []
        self.audio = SimpleNamespace(transcriptions=self)

    def create(self, **kwargs):
        self.calls.append(kwargs)
        answer = self.answers.pop(0)
        if callable(answer):
            answer = answer()
        if isinstance(answer, Exception):
            raise answer
        return answer


def _status(code):
    return APIStatusError("x", response=httpx.Response(code, request=REQUEST), body=None)


def _client(groq, *, user="user", **overrides):
    settings = Settings(**{
        "gemini_api_key": "test-key",
        "groq_api_key": "test-key",
        "groq_stt_model": "whisper-test",
        "allowed_origins": ["http://localhost:3000"],
        "use_fake_db": True,
        **overrides,
    })
    app = create_app(settings)
    app.state.token_verifier = make_test_verifier()
    app.state.gemini_client = _FailIfCalled()
    app.state.groq_client = groq
    headers = {"Authorization": f"Bearer {mint_token()}"} if user else {}
    return TestClient(app, raise_server_exceptions=False, headers=headers)


def _upload(client, data=OGG, name="note.opus"):
    return client.post("/import", files={"file": (name, data)})


def _code(res):
    return res.json()["error"]["code"]


@pytest.fixture(autouse=True)
def no_pause(monkeypatch):
    monkeypatch.setattr(voice, "_RETRY_PAUSE_SECONDS", 0)


@pytest.mark.parametrize("name", AUDIO)
@pytest.mark.parametrize("user", ["user", None])
def test_every_audio_type_with_a_safe_name(name, user):
    data, ending = AUDIO[name]
    groq = _FakeGroq(_heard(_segment(SPEECH, 6)))
    res = _upload(_client(groq, user=user), data, name)
    assert res.status_code == 200
    assert res.json() == {"text": SPEECH, "source": "voice", "warning": voice.VOICE_WARNING}
    (call,) = groq.calls
    assert call["file"] == (f"voice.{ending}", data)
    assert call["model"] == "whisper-test"
    assert call["response_format"] == "verbose_json"
    assert "language" not in call and "prompt" not in call


@pytest.mark.parametrize(
    ("name", "data"),
    [
        ("fake.ogg", b"\x89PNG\r\n\x1a\n\x00\x00"),
        ("fake.mp3", b"This is only text."),
        ("fake.wav", b"RIFF\x24\x00\x00\x00WEBPVP8 "),
        ("fake.mp3", MP3_FRAME[:40]),
        ("photo.heic", _mp4(b"heic", b"pict")),
        ("photo.m4a", _mp4(b"mif1", b"pict")),
        ("photo.avif", _mp4(b"avif", b"pict")),
        ("film.m4a", _mp4(b"isom", b"vide", b"soun")),
        ("film.webm", b"\x1a\x45\xdf\xa3\x42\x82\x84webm..V_VP8..A_OPUS"),
        ("film.ogg", b"OggS\x00\x02..\x80theora..\x01vorbis"),
    ],
)
def test_other_files_named_like_audio_are_rejected(name, data):
    res = _upload(_client(_FailIfCalled()), data, name)
    assert res.status_code == 415
    assert _code(res) == "UNSUPPORTED_FILE_TYPE"


def test_audio_with_a_wrong_name_is_still_a_voice_note():
    res = _upload(_client(_FakeGroq(_heard(_segment(SPEECH, 6)))), OGG, "brief.txt")
    assert res.json()["source"] == "voice"


@pytest.mark.parametrize(
    "heard",
    [
        _heard(),
        _heard(_segment(" .", 2)),
        _heard(_segment(" so", 8)),
        _heard(_segment(" Thank you.", 29.98), _segment(" Thank you.", 29.98)),
        _heard(_segment(" Thanks for watching!", 2, 0.9, -1.4)),
    ],
)
def test_silence_and_noise_never_become_text(heard):
    res = _upload(_client(_FakeGroq(heard)))
    assert res.status_code == 400
    assert _code(res) == "NO_SPEECH"


def test_a_short_answer_after_a_pause_is_kept():
    heard = _heard(_segment("I need a bakery website.", 3), _segment("Yes, okay.", 17))
    res = _upload(_client(_FakeGroq(heard)))
    assert res.json()["text"] == "I need a bakery website. Yes, okay."


def test_too_long():
    res = _upload(_client(_FakeGroq(_heard(_segment("word " * 2001, 900)))))
    assert res.status_code == 400
    assert _code(res) == "MESSAGE_TOO_LONG"


@pytest.mark.parametrize(
    ("answers", "status", "code"),
    [
        ([_status(429)], 503, "AI_BUSY"),
        ([_status(503), _status(503)], 503, "AI_BUSY"),
        ([_status(500)], 502, "AI_FAILED"),
        ([_status(401)], 502, "AI_FAILED"),
        ([_status(400)], 502, "AI_FAILED"),
        ([APIConnectionError(request=REQUEST)] * 2, 502, "AI_FAILED"),
        ([APITimeoutError(REQUEST)] * 2, 504, "IMPORT_TIMEOUT"),
    ],
)
def test_groq_errors_with_at_most_one_retry(answers, status, code):
    groq = _FakeGroq(*answers)
    res = _upload(_client(groq))
    assert (res.status_code, _code(res)) == (status, code)
    assert len(groq.calls) == len(answers)
    limits = [call["timeout"].read for call in groq.calls]
    assert limits[0] < 40 and all(limit < 40 for limit in limits)


def test_second_try_can_work():
    groq = _FakeGroq(APITimeoutError(REQUEST), _heard(_segment(SPEECH, 6)))
    assert _upload(_client(groq)).json()["text"] == SPEECH


def test_voice_has_its_own_time_limit():
    def slow():
        time.sleep(0.2)
        return _heard(_segment(SPEECH, 6))

    assert Settings(use_fake_db=True).voice_timeout_seconds == 40
    ok = _upload(_client(_FakeGroq(slow), import_timeout_seconds=0.05))
    assert ok.status_code == 200
    late = _upload(_client(_FakeGroq(slow), voice_timeout_seconds=0.05))
    assert (late.status_code, _code(late)) == (504, "IMPORT_TIMEOUT")


@pytest.mark.parametrize("missing", ["groq_api_key", "groq_stt_model"])
def test_without_settings_only_voice_is_off(missing):
    client = _client(_FailIfCalled(), **{missing: ""})
    res = _upload(client)
    assert (res.status_code, _code(res)) == (503, "VOICE_UNAVAILABLE")
    pdf = _make_pdf_bytes(["Build a website."])
    assert _upload(client, pdf, "a.pdf").json()["source"] == "pdf"
    assert _upload(client, b"Build a website.", "a.txt").json()["source"] == "txt"


def test_nothing_private_is_logged(caplog):
    with caplog.at_level("DEBUG"):
        _upload(_client(_FakeGroq(_heard(_segment(SPEECH, 6)))), OGG, "secret-client.opus")
        _upload(_client(_FakeGroq(_status(500))), OGG, "secret-client.opus")
    assert "secret-client" not in caplog.text
    assert "budget" not in caplog.text
    assert "OpusHead" not in caplog.text
