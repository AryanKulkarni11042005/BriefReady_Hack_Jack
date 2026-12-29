import logging
from typing import Any
from fastapi import APIRouter, Request, Response, status

from app.analysis.builder import build_project
from app.analysis.gemini import AIBusyError, AIFailedError, analyse_with_gemini
from app.analysis.quotes import verify_quotes
from app.analysis.vague import detect_vague_terms
from app.config import Settings, get_settings
from app.models import (
    AnalyseRequest,
    HealthResponse,
    Project,
    ProjectPatch,
)
from app.rate_limit import get_client_ip

logger = logging.getLogger(__name__)

router = APIRouter()


class AppError(Exception):
    """Domain error mapped directly to the API error contract."""

    def __init__(self, status_code: int, code: str, message: str) -> None:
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


def _run_analysis(message: str, settings: Settings, gemini_client: Any | None = None) -> Project:
    analysis = analyse_with_gemini(message, settings, client=gemini_client)
    if not analysis.items:
        raise AppError(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            "NO_REQUIREMENTS_FOUND",
            "This message does not appear to contain project requirements.",
        )

    verified_items, verified_questions = verify_quotes(
        message, analysis.items, analysis.questions
    )
    if not verified_items:
        # Retry Gemini once if all returned items failed quote verification
        analysis = analyse_with_gemini(message, settings, client=gemini_client)
        if not analysis.items:
            raise AppError(
                status.HTTP_422_UNPROCESSABLE_CONTENT,
                "NO_REQUIREMENTS_FOUND",
                "This message does not appear to contain project requirements.",
            )
        verified_items, verified_questions = verify_quotes(
            message, analysis.items, analysis.questions
        )
        if not verified_items:
            raise AppError(
                status.HTTP_502_BAD_GATEWAY,
                "AI_FAILED",
                "Could not verify any requirements from the AI response.",
            )

    vague_terms, all_items = detect_vague_terms(message, verified_items)
    return build_project(
        original_message=message,
        ai_title=analysis.title,
        items=all_items,
        vague_terms=vague_terms,
        questions=verified_questions,
    )


@router.get("/health", response_model=HealthResponse)
def health() -> HealthResponse:
    return HealthResponse(status="ok")


@router.post("/projects/analyse", response_model=Project)
def analyse_project(payload: AnalyseRequest, request: Request) -> Project:
    limiter = getattr(request.app.state, "rate_limiter", None)
    if limiter is not None:
        client_ip = get_client_ip(request)
        if not limiter.allow(client_ip):
            raise AppError(
                status.HTTP_429_TOO_MANY_REQUESTS,
                "RATE_LIMITED",
                "Too many requests. Please wait a minute and try again.",
            )

    trimmed = payload.message.strip()
    if not trimmed:
        raise AppError(
            status.HTTP_400_BAD_REQUEST,
            "EMPTY_MESSAGE",
            "Please paste a client message before analysing.",
        )
    if len(trimmed) > 10_000:
        raise AppError(
            status.HTTP_400_BAD_REQUEST,
            "MESSAGE_TOO_LONG",
            "Message must be 10,000 characters or fewer.",
        )

    settings = getattr(request.app.state, "settings", None) or get_settings()
    gemini_client = getattr(request.app.state, "gemini_client", None)

    try:
        project = _run_analysis(trimmed, settings, gemini_client=gemini_client)
    except AIBusyError as exc:
        raise AppError(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "AI_BUSY",
            "The AI service is busy. Please try again in a minute.",
        ) from exc
    except AIFailedError as exc:
        raise AppError(
            status.HTTP_502_BAD_GATEWAY,
            "AI_FAILED",
            "The AI service failed to analyse the message. Please try again.",
        ) from exc

    repo, db_error_cls = _get_repo(settings)
    try:
        return repo.create_project(project)
    except db_error_cls:
        logger.warning("Database save failed; returning unsaved project")
        return project
    except Exception:
        logger.warning("Unexpected save error; returning unsaved project")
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
            "SERVER_ERROR",
            "Could not load the project.",
        ) from exc

    if project is None:
        raise AppError(status.HTTP_404_NOT_FOUND, "NOT_FOUND", "Project not found.")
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
            "SERVER_ERROR",
            "Could not update the project.",
        ) from exc

    if project is None:
        raise AppError(status.HTTP_404_NOT_FOUND, "NOT_FOUND", "Project not found.")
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
            "SERVER_ERROR",
            "Could not delete the project.",
        ) from exc

    if not deleted:
        raise AppError(status.HTTP_404_NOT_FOUND, "NOT_FOUND", "Project not found.")
    return Response(status_code=status.HTTP_204_NO_CONTENT)
