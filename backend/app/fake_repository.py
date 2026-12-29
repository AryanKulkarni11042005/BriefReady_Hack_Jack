from datetime import datetime, timezone
from threading import Lock
from uuid import uuid4

from app.models import Project, ProjectPatch


class DatabaseError(Exception):
    """Raised when the database cannot be reached or fails."""


_LOCK = Lock()
_STORE: dict[str, Project] = {}


def clear_fake_db() -> None:
    with _LOCK:
        _STORE.clear()


def create_project(project: Project) -> Project:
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
        _STORE[stored.id] = stored
    return stored.model_copy(deep=True)


def get_project(project_id: str) -> Project | None:
    with _LOCK:
        found = _STORE.get(project_id)
    return found.model_copy(deep=True) if found else None


def update_project(project_id: str, patch: ProjectPatch) -> Project | None:
    updates = patch.model_dump(exclude_unset=True)
    updates["updated_at"] = datetime.now(timezone.utc)
    with _LOCK:
        existing = _STORE.get(project_id)
        if existing is None:
            return None
        updated = existing.model_copy(update=updates, deep=True)
        _STORE[project_id] = updated
    return updated.model_copy(deep=True)


def delete_project(project_id: str) -> bool:
    with _LOCK:
        return _STORE.pop(project_id, None) is not None
