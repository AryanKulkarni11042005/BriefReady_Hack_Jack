import os
from datetime import datetime, timezone
from urllib.parse import urlsplit
from uuid import uuid4

import pytest
from postgrest.exceptions import APIError
from supabase import create_client

from app.db.client import get_supabase_client
from app.db.repository import (
    create_project,
    delete_project,
    get_project,
    list_projects,
    update_project,
)
from app.models import (
    Brief,
    BriefLine,
    BriefSection,
    ChecklistItem,
    Item,
    ItemCategory,
    ItemStatus,
    MailDraft,
    Project,
    ProjectPatch,
    Question,
)

# Importing app.db.client above has already loaded .env
_LIVE_URL = os.getenv("SUPABASE_URL", "").strip()
_TEST_URL = os.getenv("SUPABASE_TEST_URL", "").strip()
_TEST_SECRET_KEY = os.getenv("SUPABASE_TEST_SECRET_KEY", "").strip()

_CHECK_VIOLATION = "23514"
_PERMISSION_DENIED = "42501"

pytestmark = pytest.mark.skipif(
    not (_TEST_URL and _TEST_SECRET_KEY),
    reason="SUPABASE_TEST_URL and SUPABASE_TEST_SECRET_KEY must be set to run database tests.",
)


def _host(url: str) -> str:
    return urlsplit(url if "://" in url else f"//{url}").netloc.lower()


@pytest.fixture(scope="module", autouse=True)
def _use_test_project():
    if _LIVE_URL and _host(_TEST_URL) == _host(_LIVE_URL):
        pytest.fail(
            "Refusing to run: SUPABASE_TEST_URL is the same project as SUPABASE_URL."
        )
    with pytest.MonkeyPatch.context() as mp:
        mp.setenv("SUPABASE_URL", _TEST_URL)
        mp.setenv("SUPABASE_SECRET_KEY", _TEST_SECRET_KEY)
        get_supabase_client.cache_clear()
        yield
    get_supabase_client.cache_clear()


def _sample_project(
    title: str = "Restaurant website",
    original_message: str = (
        "Build a modern website for my restaurant quickly. "
        "Customers should be able to order food online. I will provide the photos."
    ),
) -> Project:
    now = datetime.now(timezone.utc)
    return Project(
        id=None,
        saved=False,
        title=title,
        original_message=original_message,
        items=[
            Item(
                id="i1",
                category=ItemCategory.DELIVERABLE,
                text="Restaurant website",
                status=ItemStatus.CONFIRMED,
                quote="website for my restaurant",
                note=None,
            ),
            Item(
                id="i2",
                category=ItemCategory.FEATURE,
                text="Customers can order food online",
                status=ItemStatus.CONFIRMED,
                quote="Customers should be able to order food online",
                note=None,
            ),
            Item(
                id="i3",
                category=ItemCategory.RESPONSIBILITY,
                text="Client provides the photos",
                status=ItemStatus.CONFIRMED,
                quote="I will provide the photos",
                note=None,
            ),
            Item(
                id="i4",
                category=ItemCategory.DESIGN,
                text="Design style",
                status=ItemStatus.UNCLEAR,
                quote="modern",
                note="No style or example given",
            ),
            Item(
                id="i5",
                category=ItemCategory.DEADLINE,
                text="Delivery date",
                status=ItemStatus.UNCLEAR,
                quote="quickly",
                note="No date given",
            ),
            Item(
                id="i6",
                category=ItemCategory.DELIVERABLE,
                text="Number of pages",
                status=ItemStatus.MISSING,
                quote=None,
                note=None,
            ),
        ],
        vague_terms=["modern", "quickly"],
        brief=Brief(
            sections=[
                BriefSection(
                    heading="Deliverables",
                    lines=[
                        BriefLine(
                            text="Restaurant website",
                            to_be_confirmed=False,
                            source_item_id="i1",
                        ),
                        BriefLine(
                            text="Number of pages: To be confirmed",
                            to_be_confirmed=True,
                            source_item_id="i6",
                        ),
                    ],
                )
            ]
        ),
        checklist=[
            ChecklistItem(
                id="c1",
                text="Restaurant website",
                done=False,
                source_item_id="i1",
            ),
            ChecklistItem(
                id="c2",
                text="Customers can order food online",
                done=False,
                source_item_id="i2",
            ),
        ],
        questions=[
            Question(
                id="q1",
                priority=1,
                text="By what date do you need the website?",
                source_item_id="i5",
            ),
            Question(
                id="q2",
                priority=2,
                text="How many pages do you need?",
                source_item_id="i6",
            ),
        ],
        mail_draft=MailDraft(
            subject="A few questions before I start",
            long="Hi,\n\nThanks for the details.\n\nThank you",
            short="Hi! Before I start: 1. By what date do you need the website?",
        ),
        created_at=now,
        updated_at=now,
    )


@pytest.fixture(scope="module")
def _test_owners():
    client = get_supabase_client()
    user_a = client.auth.admin.create_user(
        {"email": f"test-a-{uuid4()}@example.com", "password": "TestPassword123!", "email_confirm": True}
    )
    user_b = client.auth.admin.create_user(
        {"email": f"test-b-{uuid4()}@example.com", "password": "TestPassword123!", "email_confirm": True}
    )
    owner_a = user_a.user.id
    owner_b = user_b.user.id
    try:
        yield owner_a, owner_b
    finally:
        client.auth.admin.delete_user(owner_a)
        client.auth.admin.delete_user(owner_b)


def test_save_and_load_plan_example(_test_owners):
    owner_id, _ = _test_owners
    created = create_project(_sample_project(), owner_id)
    try:
        assert created.id is not None
        assert created.saved is True
        loaded = get_project(created.id, owner_id)
        assert loaded is not None
        assert loaded.id == created.id
        assert loaded.saved is True
        assert loaded.title == created.title
        assert loaded.original_message == created.original_message
        assert [i.id for i in loaded.items] == ["i1", "i2", "i3", "i4", "i5", "i6"]
        assert loaded.vague_terms == created.vague_terms
        assert loaded.brief == created.brief
        assert loaded.checklist == created.checklist
        assert loaded.questions == created.questions
        assert loaded.mail_draft == created.mail_draft
    finally:
        if created.id:
            delete_project(created.id, owner_id)


def test_unicode_rupee_hindi_emoji_round_trip(_test_owners):
    owner_id, _ = _test_owners
    msg = "मुझे एक वेबसाइट चाहिए 🚀 बजट ₹50,000 है।"
    proj = _sample_project(title="Hindi + ₹50,000 🚀", original_message=msg)
    created = create_project(proj, owner_id)
    try:
        loaded = get_project(created.id, owner_id)
        assert loaded is not None
        assert loaded.title == "Hindi + ₹50,000 🚀"
        assert loaded.original_message == msg
    finally:
        if created.id:
            delete_project(created.id, owner_id)


def test_patch_title_leaves_rest_unchanged(_test_owners):
    owner_id, _ = _test_owners
    created = create_project(_sample_project(), owner_id)
    try:
        updated = update_project(created.id, ProjectPatch(title="Updated Bistro"), owner_id)
        assert updated is not None
        assert updated.title == "Updated Bistro"
        assert updated.original_message == created.original_message
        assert updated.items == created.items
        assert updated.brief == created.brief
        assert updated.checklist == created.checklist
        assert updated.questions == created.questions
        assert updated.mail_draft == created.mail_draft
        assert updated.updated_at >= created.updated_at
    finally:
        if created.id:
            delete_project(created.id, owner_id)


def test_delete_cascades_messages_and_items(_test_owners):
    owner_id, _ = _test_owners
    created = create_project(_sample_project(), owner_id)
    assert created.id is not None
    assert delete_project(created.id, owner_id) is True
    assert get_project(created.id, owner_id) is None

    client = get_supabase_client()
    msgs = client.table("messages").select("id").eq("project_id", created.id).execute()
    items = client.table("items").select("item_id").eq("project_id", created.id).execute()
    assert msgs.data == []
    assert items.data == []


def test_other_owner_cannot_open_edit_or_delete_project(_test_owners):
    owner_a, owner_b = _test_owners
    created = create_project(_sample_project(), owner_a)
    try:
        assert [p.id for p in list_projects(owner_a)] == [created.id]
        assert list_projects(owner_b) == []
        assert get_project(created.id, owner_b) is None
        assert update_project(created.id, ProjectPatch(title="Hijacked"), owner_b) is None
        assert delete_project(created.id, owner_b) is False
        assert get_project(created.id, owner_a) is not None
    finally:
        if created.id:
            delete_project(created.id, owner_a)


def test_invalid_item_rolls_back_entire_create_project(_test_owners):
    owner_id, _ = _test_owners
    client = get_supabase_client()
    marker_title = f"rollback-test-{uuid4()}"
    with pytest.raises(APIError) as error:
        client.rpc(
            "create_project",
            {
                "p_owner_id": owner_id,
                "p_title": marker_title,
                "p_original_text": "Build a website.",
                "p_brief": {"sections": []},
                "p_checklist": [],
                "p_questions": [],
                "p_mail_draft": {"subject": "s", "long": "l", "short": "sh"},
                "p_vague_terms": [],
                "p_items": [
                    {
                        "id": "i1",
                        "category": "deliverable",
                        "text": "Website",
                        "status": "confirmed",
                        "quote": "website",
                        "note": None,
                    },
                    {
                        "id": "i2",
                        "category": "invalid_category",
                        "text": "Bad",
                        "status": "confirmed",
                        "quote": "bad",
                        "note": None,
                    },
                ],
            },
        ).execute()
    assert error.value.code == _CHECK_VIOLATION

    found = client.table("projects").select("id").eq("title", marker_title).execute()
    assert found.data == []


def test_confirmed_item_without_quote_rejected_by_db(_test_owners):
    owner_id, _ = _test_owners
    client = get_supabase_client()
    marker_title = f"no-quote-test-{uuid4()}"
    with pytest.raises(APIError) as error:
        client.rpc(
            "create_project",
            {
                "p_owner_id": owner_id,
                "p_title": marker_title,
                "p_original_text": "Build a website.",
                "p_brief": {"sections": []},
                "p_checklist": [],
                "p_questions": [],
                "p_mail_draft": {"subject": "s", "long": "l", "short": "sh"},
                "p_vague_terms": [],
                "p_items": [
                    {
                        "id": "i1",
                        "category": "deliverable",
                        "text": "Website",
                        "status": "confirmed",
                        "quote": None,
                        "note": None,
                    }
                ],
            },
        ).execute()
    assert error.value.code == _CHECK_VIOLATION

    found = client.table("projects").select("id").eq("title", marker_title).execute()
    assert found.data == []


def test_publishable_key_has_no_access():
    pub_key = os.getenv("SUPABASE_TEST_PUBLISHABLE_KEY", "").strip()
    if not pub_key:
        pytest.skip("SUPABASE_TEST_PUBLISHABLE_KEY not set")

    pub_client = create_client(_TEST_URL, pub_key)
    for table in ("projects", "messages", "items"):
        with pytest.raises(APIError) as error:
            pub_client.table(table).select("*").limit(1).execute()
        assert error.value.code == _PERMISSION_DENIED

    with pytest.raises(APIError) as error:
        pub_client.rpc(
            "create_project",
            {
                "p_owner_id": str(uuid4()),
                "p_title": "blocked",
                "p_original_text": "Build a site.",
                "p_brief": {"sections": []},
                "p_checklist": [],
                "p_questions": [],
                "p_mail_draft": {"subject": "s", "long": "l", "short": "sh"},
                "p_vague_terms": [],
                "p_items": [],
            },
        ).execute()
    assert error.value.code == _PERMISSION_DENIED


def test_unknown_and_invalid_id_return_none(_test_owners):
    owner_id, _ = _test_owners
    assert get_project(str(uuid4()), owner_id) is None
    assert get_project("not-a-uuid", owner_id) is None
    assert update_project("not-a-uuid", ProjectPatch(title="x"), owner_id) is None
    assert delete_project("not-a-uuid", owner_id) is False
