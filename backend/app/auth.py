from dataclasses import dataclass
from uuid import UUID

import jwt
from fastapi import Request, status
from jwt import PyJWKClient

from app.config import Settings, get_settings
from app.models import ErrorCode


class UnauthorizedError(Exception):
    """Raised when a bearer token is missing, invalid, or expired."""


@dataclass(frozen=True)
class CurrentUser:
    user_id: str
    is_anonymous: bool = False


class SupabaseTokenVerifier:
    """Verifies Supabase JWTs using the project's JWKS public signing keys."""

    def __init__(self, supabase_url: str, jwk_client: PyJWKClient | None = None) -> None:
        base = supabase_url.rstrip("/")
        if not base:
            raise ValueError("SUPABASE_URL is required for JWT verification.")
        self.issuer = f"{base}/auth/v1"
        self.jwk_client = jwk_client or PyJWKClient(
            f"{self.issuer}/.well-known/jwks.json",
            cache_keys=True,
        )

    def verify(self, token: str) -> CurrentUser:
        try:
            signing_key = self.jwk_client.get_signing_key_from_jwt(token)
            claims = jwt.decode(
                token,
                signing_key.key,
                algorithms=["ES256", "RS256"],
                audience="authenticated",
                issuer=self.issuer,
                leeway=30,
                options={"require": ["exp", "sub", "aud", "iss"]},
            )
            sub = str(claims["sub"])
            UUID(sub)
        except Exception as exc:
            raise UnauthorizedError("Invalid or expired authentication token.") from exc

        return CurrentUser(
            user_id=sub,
            is_anonymous=bool(claims.get("is_anonymous", False)),
        )


def _get_verifier(request: Request, settings: Settings) -> SupabaseTokenVerifier:
    verifier = getattr(request.app.state, "token_verifier", None)
    if verifier is not None:
        return verifier
    if not settings.supabase_url:
        raise UnauthorizedError("Authentication is not configured.")
    verifier = SupabaseTokenVerifier(settings.supabase_url)
    request.app.state.token_verifier = verifier
    return verifier


def require_user(request: Request) -> CurrentUser:
    from app.routes import AppError

    auth_header = request.headers.get("authorization", "")
    parts = auth_header.split(None, 1)
    if len(parts) != 2 or parts[0].lower() != "bearer" or not parts[1].strip():
        raise AppError(
            status.HTTP_401_UNAUTHORIZED,
            ErrorCode.UNAUTHORIZED,
            "Please sign in to continue.",
        )

    settings = getattr(request.app.state, "settings", None) or get_settings()
    try:
        verifier = _get_verifier(request, settings)
        return verifier.verify(parts[1].strip())
    except UnauthorizedError as exc:
        raise AppError(
            status.HTTP_401_UNAUTHORIZED,
            ErrorCode.UNAUTHORIZED,
            "Your session has expired or is invalid. Please sign in again.",
        ) from exc


def optional_user(request: Request) -> CurrentUser | None:
    auth_header = request.headers.get("authorization", "").strip()
    if not auth_header:
        return None
    return require_user(request)
