import os
from functools import lru_cache
from pathlib import Path

from dotenv import load_dotenv
from supabase import Client, create_client

from app.db.errors import DatabaseError

_ROOT_ENV = Path(__file__).resolve().parents[3] / ".env"
_BACKEND_ENV = Path(__file__).resolve().parents[2] / ".env"
if _BACKEND_ENV.exists():
    load_dotenv(_BACKEND_ENV, override=False)
if _ROOT_ENV.exists():
    load_dotenv(_ROOT_ENV, override=False)


@lru_cache(maxsize=1)
def get_supabase_client() -> Client:
    url = os.getenv("SUPABASE_URL", "").strip()
    secret_key = os.getenv("SUPABASE_SECRET_KEY", "").strip()
    if not url or not secret_key:
        raise DatabaseError("Database is not configured.")
    try:
        return create_client(url, secret_key)
    except Exception as exc:
        raise DatabaseError("Could not initialize database client.") from exc
