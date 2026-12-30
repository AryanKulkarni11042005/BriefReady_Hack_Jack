import logging
from typing import Any

from fastapi import APIRouter, Depends, Request, Response, status
from starlette.datastructures import UploadFile

from app.analysis.builder import build_project
from app.analysis.common import AIBusyError, AIFailedError
from app.analysis.provider import analyse
from app.analysis.vague import clarify_vague_items
from app.auth import CurrentUser, optional_user, require_user
from app.config import Settings, get_settings
from app.importers import ImportError as FileImportError
from app.importers import run_import_async
from app.models import (
    AnalyseRequest,
    ErrorCode,
    HealthResponse,
    ImportResponse,
    Project,
    ProjectPatch,
    ProjectSummary,
)
from app.sample_project import build_restaurant_sample

logger = logging.getLogger(__name__)

router = APIRouter()

_UPLOAD_CHUNK_BYTES = 64 * 1024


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


@router.post("/import", response_model=ImportResponse)
async def import_endpoint(
    request: Request,
    _user: CurrentUser | None = Depends(optional_user),
) -> ImportResponse:
    settings = getattr(request.app.state, "settings", None) or get_settings()
    form = await request.form()
    try:
        files = [
            value
            for _key, value in form.multi_items()
            if isinstance(value, UploadFile)
        ]
        if len(files) != 1:
            raise AppError(
                status.HTTP_400_BAD_REQUEST,
                ErrorCode.INVALID_REQUEST,
                "Please upload exactly one file.",
            )
        upload = files[0]
        chunks: list[bytes] = []
        total = 0
        while True:
            chunk = await upload.read(_UPLOAD_CHUNK_BYTES)
            if not chunk:
                break
            total += len(chunk)
            if total > settings.max_upload_bytes:
                raise AppError(
                    413,
                    ErrorCode.FILE_TOO_LARGE,
                    "File must be 10 MB or smaller.",
                )
            chunks.append(chunk)
        filename = upload.filename
    finally:
        await form.close()

    data = b"".join(chunks)
    try:
        result = await run_import_async(
            data,
            filename,
            settings.import_timeout_seconds,
            max_pdf_pages=settings.max_pdf_pages,
            settings=settings,
            groq_client=getattr(request.app.state, "groq_client", None),
        )
    except FileImportError as exc:
        raise AppError(exc.status_code, exc.code, exc.message) from exc

    return ImportResponse(
        text=result.text,
        source=result.source,
        warning=result.warning,
    )


@router.get("/projects", response_model=list[ProjectSummary])
def list_projects_endpoint(
    request: Request,
    user: CurrentUser = Depends(require_user),
) -> list[ProjectSummary]:
    settings = getattr(request.app.state, "settings", None) or get_settings()
    repo, db_error_cls = _get_repo(settings)
    try:
        return repo.list_projects(user.user_id)
    except db_error_cls as exc:
        raise AppError(
            status.HTTP_500_INTERNAL_SERVER_ERROR,
            ErrorCode.SERVER_ERROR,
            "Could not load projects.",
        ) from exc


@router.post("/projects", response_model=Project)
def save_project_endpoint(
    payload: Project,
    request: Request,
    user: CurrentUser = Depends(require_user),
) -> Project:
    settings = getattr(request.app.state, "settings", None) or get_settings()
    repo, db_error_cls = _get_repo(settings)
    to_save = payload.model_copy(update={"id": None, "saved": False})
    try:
        return repo.create_project(to_save, user.user_id)
    except db_error_cls as exc:
        raise AppError(
            status.HTTP_500_INTERNAL_SERVER_ERROR,
            ErrorCode.SERVER_ERROR,
            "Could not save the project.",
        ) from exc


@router.delete("/projects", status_code=status.HTTP_204_NO_CONTENT)
def delete_all_projects_endpoint(
    request: Request,
    user: CurrentUser = Depends(require_user),
) -> Response:
    settings = getattr(request.app.state, "settings", None) or get_settings()
    repo, db_error_cls = _get_repo(settings)
    try:
        repo.delete_all_projects(user.user_id)
    except db_error_cls as exc:
        raise AppError(
            status.HTTP_500_INTERNAL_SERVER_ERROR,
            ErrorCode.SERVER_ERROR,
            "Could not delete projects.",
        ) from exc
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/projects/sample", response_model=Project)
def create_judge_sample_endpoint(
    request: Request,
    user: CurrentUser = Depends(require_user),
) -> Project:
    settings = getattr(request.app.state, "settings", None) or get_settings()
    repo, db_error_cls = _get_repo(settings)
    try:
        existing = repo.list_projects(user.user_id)
        if existing:
            found = repo.get_project(existing[0].id, user.user_id)
            if found is not None:
                return found
        return repo.create_project(build_restaurant_sample(), user.user_id)
    except db_error_cls as exc:
        raise AppError(
            status.HTTP_500_INTERNAL_SERVER_ERROR,
            ErrorCode.SERVER_ERROR,
            "Could not create sample project.",
        ) from exc


@router.post("/projects/analyse", response_model=Project)
def analyse_project(
    payload: AnalyseRequest,
    request: Request,
    user: CurrentUser | None = Depends(optional_user),
) -> Project:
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

    if user is None:
        return project

    try:
        repo, _ = _get_repo(settings)
        return repo.create_project(project, user.user_id)
    except Exception as exc:
        logger.warning(
            "Save failed (%s); returning unsaved project", type(exc).__name__
        )
        return project


@router.get("/projects/{project_id}", response_model=Project)
def get_project_endpoint(
    project_id: str,
    request: Request,
    user: CurrentUser = Depends(require_user),
) -> Project:
    settings = getattr(request.app.state, "settings", None) or get_settings()
    repo, db_error_cls = _get_repo(settings)
    try:
        project = repo.get_project(project_id, user.user_id)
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
    project_id: str,
    patch: ProjectPatch,
    request: Request,
    user: CurrentUser = Depends(require_user),
) -> Project:
    settings = getattr(request.app.state, "settings", None) or get_settings()
    repo, db_error_cls = _get_repo(settings)
    try:
        project = repo.update_project(project_id, patch, user.user_id)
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
def delete_project_endpoint(
    project_id: str,
    request: Request,
    user: CurrentUser = Depends(require_user),
) -> Response:
    settings = getattr(request.app.state, "settings", None) or get_settings()
    repo, db_error_cls = _get_repo(settings)
    try:
        deleted = repo.delete_project(project_id, user.user_id)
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
