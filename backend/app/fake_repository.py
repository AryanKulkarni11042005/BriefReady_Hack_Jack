from datetime import datetime, timezone
from threading import Lock
from uuid import uuid4

from app.models import Project, ProjectPatch, ProjectSummary


class DatabaseError(Exception):
    """Raised when the database cannot be reached or fails."""


_LOCK = Lock()
_STORE: dict[str, tuple[str, Project]] = {}


def clear_fake_db() -> None:
    with _LOCK:
        _STORE.clear()


def create_project(project: Project, owner_id: str) -> Project:
    now = datetime.now(timezone.utc)
    stored = project.model_copy(
        update={
            "id": str(uuid4()),
            "saved": True,
            "created_at": now,
            "updated_at": now,
        },
        deep=True,
    )
    with _LOCK:
        _STORE[stored.id] = (owner_id, stored)
    return stored.model_copy(deep=True)


def list_projects(owner_id: str) -> list[ProjectSummary]:
    with _LOCK:
        owned = [
            proj for proj_owner, proj in _STORE.values() if proj_owner == owner_id
        ]
    owned.sort(key=lambda p: p.updated_at, reverse=True)
    return [
        ProjectSummary(
            id=proj.id or "",
            title=proj.title,
            created_at=proj.created_at,
            updated_at=proj.updated_at,
        )
        for proj in owned[:50]
    ]


def get_project(project_id: str, owner_id: str) -> Project | None:
    with _LOCK:
        entry = _STORE.get(project_id)
    if entry is None or entry[0] != owner_id:
        return None
    return entry[1].model_copy(deep=True)


def update_project(
    project_id: str, patch: ProjectPatch, owner_id: str
) -> Project | None:
    updates = patch.model_dump(exclude_unset=True)
    updates["updated_at"] = datetime.now(timezone.utc)
    with _LOCK:
        entry = _STORE.get(project_id)
        if entry is None or entry[0] != owner_id:
            return None
        updated = entry[1].model_copy(update=updates, deep=True)
        _STORE[project_id] = (owner_id, updated)
    return updated.model_copy(deep=True)


def delete_project(project_id: str, owner_id: str) -> bool:
    with _LOCK:
        entry = _STORE.get(project_id)
        if entry is None or entry[0] != owner_id:
            return False
        del _STORE[project_id]
        return True


def delete_all_projects(owner_id: str) -> int:
    with _LOCK:
        to_delete = [pid for pid, (owner, _) in _STORE.items() if owner == owner_id]
        for pid in to_delete:
            del _STORE[pid]
        return len(to_delete)
