import logging
from typing import Any

from fastapi import APIRouter, Request, Response, status

from app.analysis.builder import build_project
from app.analysis.common import AIBusyError, AIFailedError
from app.analysis.provider import analyse
from app.analysis.vague import clarify_vague_items
from app.config import Settings, get_settings
from app.models import (
    AnalyseRequest,
    ErrorCode,
    HealthResponse,
    Project,
    ProjectPatch,
)

logger = logging.getLogger(__name__)

router = APIRouter()


class AppError(Exception):
    def __init__(self, status_code: int, code: ErrorCode, message: str) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message


def _get_repo(settings: Settings):
    if settings.use_fake_db:
        from app import fake_repository

        return fake_repository, fake_repository.DatabaseError

    from app.db import errors as db_errors
    from app.db import repository as db_repository

    return db_repository, db_errors.DatabaseError


def run_analysis(
    message: str,
    settings: Settings,
    gemini_client: Any | None = None,
    groq_client: Any | None = None,
) -> Project:
    analysis = analyse(message, settings, gemini_client, groq_client)
    if not analysis.items:
        raise AppError(
            422,
            ErrorCode.NO_REQUIREMENTS_FOUND,
            "This message does not appear to contain project requirements.",
        )

    vague_terms, items, questions = clarify_vague_items(
        message, analysis.items, analysis.questions
    )
    return build_project(
        original_message=message,
        ai_title=analysis.title,
        items=items,
        vague_terms=vague_terms,
        questions=questions,
    )


@router.head("/health", include_in_schema=False)
@router.get("/health", response_model=HealthResponse)
def health() -> HealthResponse:
    return HealthResponse(status="ok")


@router.post("/projects/analyse", response_model=Project)
def analyse_project(payload: AnalyseRequest, request: Request) -> Project:
    settings = getattr(request.app.state, "settings", None) or get_settings()
    gemini_client = getattr(request.app.state, "gemini_client", None)
    groq_client = getattr(request.app.state, "groq_client", None)

    try:
        project = run_analysis(payload.message, settings, gemini_client, groq_client)
    except AIBusyError as exc:
        raise AppError(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            ErrorCode.AI_BUSY,
            "The AI service is busy. Please try again in a minute.",
        ) from exc
    except AIFailedError as exc:
        raise AppError(
            status.HTTP_502_BAD_GATEWAY,
            ErrorCode.AI_FAILED,
            "The AI service failed to analyse the message. Please try again.",
        ) from exc

    try:
        repo, _ = _get_repo(settings)
        return repo.create_project(project)
    except Exception as exc:
        logger.warning(
            "Save failed (%s); returning unsaved project", type(exc).__name__
        )
        return project


@router.get("/projects/{project_id}", response_model=Project)
def get_project_endpoint(project_id: str, request: Request) -> Project:
    settings = getattr(request.app.state, "settings", None) or get_settings()
    repo, db_error_cls = _get_repo(settings)
    try:
        project = repo.get_project(project_id)
    except db_error_cls as exc:
        raise AppError(
            status.HTTP_500_INTERNAL_SERVER_ERROR,
            ErrorCode.SERVER_ERROR,
            "Could not load the project.",
        ) from exc

    if project is None:
        raise AppError(
            status.HTTP_404_NOT_FOUND, ErrorCode.NOT_FOUND, "Project not found."
        )
    return project


@router.patch("/projects/{project_id}", response_model=Project)
def update_project_endpoint(
    project_id: str, patch: ProjectPatch, request: Request
) -> Project:
    settings = getattr(request.app.state, "settings", None) or get_settings()
    repo, db_error_cls = _get_repo(settings)
    try:
        project = repo.update_project(project_id, patch)
    except db_error_cls as exc:
        raise AppError(
            status.HTTP_500_INTERNAL_SERVER_ERROR,
            ErrorCode.SERVER_ERROR,
            "Could not update the project.",
        ) from exc

    if project is None:
        raise AppError(
            status.HTTP_404_NOT_FOUND, ErrorCode.NOT_FOUND, "Project not found."
        )
    return project


@router.delete("/projects/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_project_endpoint(project_id: str, request: Request) -> Response:
    settings = getattr(request.app.state, "settings", None) or get_settings()
    repo, db_error_cls = _get_repo(settings)
    try:
        deleted = repo.delete_project(project_id)
    except db_error_cls as exc:
        raise AppError(
            status.HTTP_500_INTERNAL_SERVER_ERROR,
            ErrorCode.SERVER_ERROR,
            "Could not delete the project.",
        ) from exc

    if not deleted:
        raise AppError(
            status.HTTP_404_NOT_FOUND, ErrorCode.NOT_FOUND, "Project not found."
        )
    return Response(status_code=status.HTTP_204_NO_CONTENT)
