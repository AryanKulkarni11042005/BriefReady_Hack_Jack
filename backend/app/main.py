import logging

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.config import Settings, get_settings
from app.models import ErrorCode, ErrorDetail, ErrorResponse
from app.rate_limit import RateLimiter, get_client_ip
from app.routes import AppError, router

logger = logging.getLogger(__name__)


def _error_response(status_code: int, code: ErrorCode, message: str) -> JSONResponse:
    body = ErrorResponse(error=ErrorDetail(code=code, message=message))
    return JSONResponse(status_code=status_code, content=body.model_dump(mode="json"))


def create_app(settings: Settings | None = None) -> FastAPI:
    cfg = settings or get_settings()
    app = FastAPI(title="BriefReady API")
    app.state.settings = cfg
    app.state.rate_limiter = RateLimiter(
        max_requests=cfg.rate_limit_per_minute, window_seconds=60
    )
    app.state.gemini_client = None

    @app.middleware("http")
    async def limit_analyse_requests(request: Request, call_next):
        if (
            request.method == "POST"
            and request.url.path.rstrip("/") == "/projects/analyse"
        ):
            limiter = getattr(request.app.state, "rate_limiter", None)
            if limiter is not None and not limiter.allow(get_client_ip(request)):
                return _error_response(
                    status.HTTP_429_TOO_MANY_REQUESTS,
                    ErrorCode.RATE_LIMITED,
                    "Too many requests. Please wait a minute and try again.",
                )
        return await call_next(request)

    app.add_middleware(
        CORSMiddleware,
        allow_origins=cfg.allowed_origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type"],
    )

    @app.exception_handler(AppError)
    async def handle_app_error(_request: Request, exc: AppError) -> JSONResponse:
        return _error_response(exc.status_code, exc.code, exc.message)

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(
        request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        if request.url.path.rstrip("/") == "/projects/analyse":
            for err in exc.errors():
                loc = err.get("loc", ())
                if loc and loc[-1] == "message":
                    err_type = err.get("type")
                    if err_type == "string_too_short":
                        return _error_response(
                            status.HTTP_400_BAD_REQUEST,
                            ErrorCode.EMPTY_MESSAGE,
                            "Please paste a client message before analysing.",
                        )
                    if err_type == "string_too_long":
                        return _error_response(
                            status.HTTP_400_BAD_REQUEST,
                            ErrorCode.MESSAGE_TOO_LONG,
                            "Message must be 10,000 characters or fewer.",
                        )
        return _error_response(
            status.HTTP_400_BAD_REQUEST,
            ErrorCode.INVALID_REQUEST,
            "Invalid request payload.",
        )

    @app.exception_handler(StarletteHTTPException)
    async def handle_http_exception(
        _request: Request, exc: StarletteHTTPException
    ) -> JSONResponse:
        if exc.status_code == status.HTTP_404_NOT_FOUND:
            return _error_response(
                status.HTTP_404_NOT_FOUND, ErrorCode.NOT_FOUND, "Not found."
            )
        return _error_response(
            exc.status_code, ErrorCode.INVALID_REQUEST, "Invalid request."
        )

    @app.exception_handler(Exception)
    async def handle_unexpected_error(
        _request: Request, exc: Exception
    ) -> JSONResponse:
        logger.error("Unhandled server error: %s", type(exc).__name__)
        return _error_response(
            status.HTTP_500_INTERNAL_SERVER_ERROR,
            ErrorCode.SERVER_ERROR,
            "An unexpected error occurred.",
        )

    app.include_router(router)
    return app


app = create_app()
