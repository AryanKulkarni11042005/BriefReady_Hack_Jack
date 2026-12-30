import json
from datetime import timedelta
from types import SimpleNamespace

from fastapi.testclient import TestClient

from app.config import Settings
from app.fake_repository import clear_fake_db
from app.main import create_app
from tests.auth_helpers import make_test_verifier, mint_token


class _FakeModels:
    def __init__(self, payload: dict) -> None:
        self._payload = payload

    def generate_content(self, **_kwargs):
        return SimpleNamespace(text=json.dumps(self._payload))


class _FakeGeminiClient:
    def __init__(self, payload: dict) -> None:
        self.models = _FakeModels(payload)


def _make_auth_client() -> TestClient:
    clear_fake_db()
    settings = Settings(
        gemini_api_key="test-key",
        gemini_model="gemini-2.5-flash",
        allowed_origins=["http://localhost:3000"],
        use_fake_db=True,
    )
    app = create_app(settings)
    app.state.token_verifier = make_test_verifier()
    app.state.gemini_client = _FakeGeminiClient(
        {
            "title": "Bakery website",
            "items": [
                {
                    "id": "i1",
                    "category": "deliverable",
                    "text": "Bakery website",
                    "status": "confirmed",
                    "quote": "website for my bakery",
                    "note": None,
                }
            ],
            "questions": [],
        }
    )
    return TestClient(app, raise_server_exceptions=False)


def test_health_is_open_without_token():
    client = _make_auth_client()
    assert client.get("/health").status_code == 200
    assert client.head("/health").status_code == 200


def test_missing_invalid_and_expired_tokens_return_401():
    client = _make_auth_client()
    expired = mint_token(expires_delta=timedelta(minutes=-5))
    wrong_sig = mint_token(use_wrong_key=True)

    protected = [
        ("GET", "/projects"),
        ("POST", "/projects/sample"),
        ("DELETE", "/projects"),
        ("GET", "/projects/00000000-0000-0000-0000-000000000001"),
        ("PATCH", "/projects/00000000-0000-0000-0000-000000000001", {"json": {"title": "x"}}),
        ("DELETE", "/projects/00000000-0000-0000-0000-000000000001"),
    ]

    for method, path, *rest in protected:
        kwargs = rest[0] if rest else {}
        for headers in (
            {},
            {"Authorization": "Bearer not-a-jwt"},
            {"Authorization": f"Bearer {wrong_sig}"},
            {"Authorization": f"Bearer {expired}"},
        ):
            res = client.request(method, path, headers=headers, **kwargs)
            assert res.status_code == 401, (method, path, headers, res.text)
            body = res.json()
            assert body["error"]["code"] == "UNAUTHORIZED"
            assert isinstance(body["error"]["message"], str)

    # Guest access without token works on /projects/analyse (never saved to DB) and /import,
    # while invalid/expired tokens are still rejected with 401.
    guest_analyse = client.post(
        "/projects/analyse",
        json={"message": "Build a website for my bakery."},
    )
    assert guest_analyse.status_code == 200
    assert guest_analyse.json()["saved"] is False
    assert guest_analyse.json()["id"] is None

    guest_import = client.post(
        "/import",
        files={"file": ("a.txt", b"Build a website for my bakery.", "text/plain")},
    )
    assert guest_import.status_code == 200

    for headers in (
        {"Authorization": "Bearer not-a-jwt"},
        {"Authorization": f"Bearer {wrong_sig}"},
        {"Authorization": f"Bearer {expired}"},
    ):
        assert (
            client.post(
                "/projects/analyse",
                json={"message": "Build a website for my bakery."},
                headers=headers,
            ).status_code
            == 401
        )
        assert (
            client.post(
                "/import",
                files={"file": ("a.txt", b"hello", "text/plain")},
                headers=headers,
            ).status_code
            == 401
        )


def test_two_users_cannot_access_each_others_projects():
    client = _make_auth_client()
    user_a = "11111111-1111-1111-1111-111111111111"
    user_b = "22222222-2222-2222-2222-222222222222"
    headers_a = {"Authorization": f"Bearer {mint_token(user_a)}"}
    headers_b = {"Authorization": f"Bearer {mint_token(user_b)}"}

    created = client.post(
        "/projects/analyse",
        json={"message": "Build a website for my bakery."},
        headers=headers_a,
    )
    assert created.status_code == 200
    project_id = created.json()["id"]

    # User A sees it in their list and can open it
    list_a = client.get("/projects", headers=headers_a)
    assert list_a.status_code == 200
    assert [p["id"] for p in list_a.json()] == [project_id]
    assert client.get(f"/projects/{project_id}", headers=headers_a).status_code == 200

    # User B sees empty list and gets 404 on GET, PATCH, DELETE
    list_b = client.get("/projects", headers=headers_b)
    assert list_b.status_code == 200
    assert list_b.json() == []

    for method, extra in (
        ("GET", {}),
        ("PATCH", {"json": {"title": "Hijacked"}}),
        ("DELETE", {}),
    ):
        res = client.request(method, f"/projects/{project_id}", headers=headers_b, **extra)
        assert res.status_code == 404
        assert res.json()["error"]["code"] == "NOT_FOUND"

    # Project still intact for User A
    after = client.get(f"/projects/{project_id}", headers=headers_a)
    assert after.status_code == 200
    assert after.json()["title"] == "Bakery website"


def test_judge_anonymous_flow_creates_own_sample():
    client = _make_auth_client()
    judge_1 = "33333333-3333-3333-3333-333333333333"
    judge_2 = "44444444-4444-4444-4444-444444444444"
    h1 = {"Authorization": f"Bearer {mint_token(judge_1, is_anonymous=True)}"}
    h2 = {"Authorization": f"Bearer {mint_token(judge_2, is_anonymous=True)}"}

    s1 = client.post("/projects/sample", headers=h1)
    assert s1.status_code == 200
    p1 = s1.json()
    assert p1["saved"] is True
    assert p1["id"] is not None
    assert p1["title"] == "Restaurant website"

    # Calling again is idempotent for the same judge
    s1_again = client.post("/projects/sample", headers=h1)
    assert s1_again.status_code == 200
    assert s1_again.json()["id"] == p1["id"]

    # Appears in judge 1's sidebar list and opens cleanly
    listed = client.get("/projects", headers=h1)
    assert listed.status_code == 200
    assert [p["id"] for p in listed.json()] == [p1["id"]]
    assert client.get(f"/projects/{p1['id']}", headers=h1).status_code == 200

    # Judge 2 gets their own separate copy
    s2 = client.post("/projects/sample", headers=h2)
    assert s2.status_code == 200
    p2 = s2.json()
    assert p2["id"] != p1["id"]
    assert client.get(f"/projects/{p1['id']}", headers=h2).status_code == 404


def test_sync_local_project_and_delete_all_scoped_to_owner():
    client = _make_auth_client()
    user_a = "55555555-5555-5555-5555-555555555555"
    user_b = "66666666-6666-6666-6666-666666666666"
    h_a = {"Authorization": f"Bearer {mint_token(user_a)}"}
    h_b = {"Authorization": f"Bearer {mint_token(user_b)}"}

    sample = client.post("/projects/sample", headers=h_b).json()
    # User A syncs a local copy into User A's account
    synced = client.post("/projects", json=sample, headers=h_a)
    assert synced.status_code == 200
    synced_id = synced.json()["id"]
    assert synced_id != sample["id"]
    assert synced.json()["saved"] is True

    # Deleting all of User A's projects leaves User B's project untouched
    del_a = client.delete("/projects", headers=h_a)
    assert del_a.status_code == 204
    assert client.get("/projects", headers=h_a).json() == []
    assert [p["id"] for p in client.get("/projects", headers=h_b).json()] == [sample["id"]]
