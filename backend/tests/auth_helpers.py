from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from uuid import uuid4

import jwt
from cryptography.hazmat.primitives.asymmetric import ec

from app.auth import SupabaseTokenVerifier

TEST_SUPABASE_URL = "https://test-project.supabase.co"
TEST_ISSUER = f"{TEST_SUPABASE_URL}/auth/v1"

_PRIVATE_KEY = ec.generate_private_key(ec.SECP256R1())
_PUBLIC_KEY = _PRIVATE_KEY.public_key()

_OTHER_PRIVATE_KEY = ec.generate_private_key(ec.SECP256R1())


class _FakeJWKClient:
    def __init__(self, public_key) -> None:
        self._key = public_key

    def get_signing_key_from_jwt(self, _token: str) -> SimpleNamespace:
        return SimpleNamespace(key=self._key)


def make_test_verifier() -> SupabaseTokenVerifier:
    return SupabaseTokenVerifier(
        TEST_SUPABASE_URL,
        jwk_client=_FakeJWKClient(_PUBLIC_KEY),
    )


def mint_token(
    user_id: str | None = None,
    *,
    is_anonymous: bool = False,
    expires_delta: timedelta = timedelta(minutes=15),
    use_wrong_key: bool = False,
) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": user_id or str(uuid4()),
        "aud": "authenticated",
        "iss": TEST_ISSUER,
        "iat": int(now.timestamp()),
        "exp": int((now + expires_delta).timestamp()),
        "is_anonymous": is_anonymous,
    }
    key = _OTHER_PRIVATE_KEY if use_wrong_key else _PRIVATE_KEY
    return jwt.encode(payload, key, algorithm="ES256")
