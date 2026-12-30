from uuid import UUID

from app.db.client import get_supabase_client
from app.db.errors import DatabaseError
from app.models import Item, Project, ProjectPatch, ProjectSummary


def _is_valid_uuid(value: str) -> bool:
    try:
        UUID(value)
        return True
    except (ValueError, TypeError):
        return False


def _build_project_from_rows(
    project_row: dict,
    original_message: str,
    item_rows: list[dict],
) -> Project:
    items = [
        Item(
            id=row["item_id"],
            category=row["category"],
            text=row["text"],
            status=row["status"],
            quote=row.get("quote"),
            note=row.get("note"),
        )
        for row in item_rows
    ]
    return Project(
        id=str(project_row["id"]),
        saved=True,
        title=project_row["title"],
        original_message=original_message,
        items=items,
        vague_terms=project_row["vague_terms"],
        brief=project_row["brief"],
        checklist=project_row["checklist"],
        questions=project_row["questions"],
        mail_draft=project_row["mail_draft"],
        created_at=project_row["created_at"],
        updated_at=project_row["updated_at"],
    )


def create_project(project: Project, owner_id: str) -> Project:
    if not _is_valid_uuid(owner_id):
        raise DatabaseError("Invalid owner id.")

    client = get_supabase_client()
    payload = project.model_dump(mode="json")
    try:
        res = client.rpc(
            "create_project",
            {
                "p_owner_id": owner_id,
                "p_title": payload["title"],
                "p_original_text": payload["original_message"],
                "p_brief": payload["brief"],
                "p_checklist": payload["checklist"],
                "p_questions": payload["questions"],
                "p_mail_draft": payload["mail_draft"],
                "p_vague_terms": payload["vague_terms"],
                "p_items": payload["items"],
            },
        ).execute()
    except DatabaseError:
        raise
    except Exception as exc:
        raise DatabaseError("Could not save project.") from exc

    data = res.data
    if not isinstance(data, dict):
        raise DatabaseError("Unexpected database response.")

    return Project(
        id=str(data["id"]),
        saved=True,
        title=data["title"],
        original_message=data["original_message"],
        items=project.items,
        vague_terms=data["vague_terms"],
        brief=data["brief"],
        checklist=data["checklist"],
        questions=data["questions"],
        mail_draft=data["mail_draft"],
        created_at=data["created_at"],
        updated_at=data["updated_at"],
    )


def list_projects(owner_id: str) -> list[ProjectSummary]:
    if not _is_valid_uuid(owner_id):
        return []

    client = get_supabase_client()
    try:
        res = (
            client.table("projects")
            .select("id, title, created_at, updated_at")
            .eq("owner_id", owner_id)
            .order("updated_at", desc=True)
            .limit(50)
            .execute()
        )
    except DatabaseError:
        raise
    except Exception as exc:
        raise DatabaseError("Could not list projects.") from exc

    return [
        ProjectSummary(
            id=str(row["id"]),
            title=row["title"],
            created_at=row["created_at"],
            updated_at=row["updated_at"],
        )
        for row in (res.data or [])
    ]


def get_project(project_id: str, owner_id: str) -> Project | None:
    if not _is_valid_uuid(project_id) or not _is_valid_uuid(owner_id):
        return None

    client = get_supabase_client()
    try:
        proj_res = (
            client.table("projects")
            .select("*")
            .eq("id", project_id)
            .eq("owner_id", owner_id)
            .maybe_single()
            .execute()
        )
        if proj_res is None or not proj_res.data:
            return None

        msg_res = (
            client.table("messages")
            .select("original_text")
            .eq("project_id", project_id)
            .order("position")
            .limit(1)
            .execute()
        )
        original_message = (
            msg_res.data[0]["original_text"] if msg_res.data else ""
        )

        items_res = (
            client.table("items")
            .select("item_id, category, text, status, quote, note, position")
            .eq("project_id", project_id)
            .order("position")
            .execute()
        )
    except DatabaseError:
        raise
    except Exception as exc:
        raise DatabaseError("Could not load project.") from exc

    return _build_project_from_rows(
        proj_res.data,
        original_message,
        items_res.data or [],
    )


def update_project(
    project_id: str, patch: ProjectPatch, owner_id: str
) -> Project | None:
    if not _is_valid_uuid(project_id) or not _is_valid_uuid(owner_id):
        return None

    updates = patch.model_dump(mode="json", exclude_unset=True)
    if not updates:
        return get_project(project_id, owner_id)

    client = get_supabase_client()
    try:
        res = (
            client.table("projects")
            .update(updates)
            .eq("id", project_id)
            .eq("owner_id", owner_id)
            .execute()
        )
        if not res.data:
            return None
    except DatabaseError:
        raise
    except Exception as exc:
        raise DatabaseError("Could not update project.") from exc

    return get_project(project_id, owner_id)


def delete_project(project_id: str, owner_id: str) -> bool:
    if not _is_valid_uuid(project_id) or not _is_valid_uuid(owner_id):
        return False

    client = get_supabase_client()
    try:
        res = (
            client.table("projects")
            .delete()
            .eq("id", project_id)
            .eq("owner_id", owner_id)
            .execute()
        )
        return bool(res.data)
    except DatabaseError:
        raise
    except Exception as exc:
        raise DatabaseError("Could not delete project.") from exc


def delete_all_projects(owner_id: str) -> int:
    if not _is_valid_uuid(owner_id):
        return 0

    client = get_supabase_client()
    try:
        res = (
            client.table("projects")
            .delete()
            .eq("owner_id", owner_id)
            .execute()
        )
        return len(res.data or [])
    except DatabaseError:
        raise
    except Exception as exc:
        raise DatabaseError("Could not delete projects.") from exc
