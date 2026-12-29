# Backend Handoff for Harshal

Aditya's backend work is ready for you to plug in the database (`backend/app/db/`), SQL migrations (`supabase/migrations/`), test cases (`backend/tests/cases/`), and Render deployment. Follow [Plan.md](Plan.md) sections 5–7 and [Database_Prompt.md](Database_Prompt.md) alongside this note.

## 1. What Aditya has done

All backend files outside `backend/app/db/` are complete and pushed on branch `aditya`:

| File | What it does |
|---|---|
| `backend/app/models.py` | All Section 5 Pydantic models, `ItemStatus`, `ItemCategory`, and `ErrorCode` enums, `Item` quote validator, `AnalyseRequest` (trimmed, 1–10,000 chars), `Project` (non-null UTC timestamps, max 8 unique-priority questions), `ProjectPatch` (`extra="forbid"`, rejects explicit `null`s), `ErrorResponse`, `HealthResponse`. |
| `backend/app/config.py` | Loads `GEMINI_API_KEY`, `GEMINI_MODEL` (no hardcoded fallback), `ALLOWED_ORIGINS`, `USE_FAKE_DB` from env (`.env` in `backend/` or repo root). Startup fails if `USE_FAKE_DB` is missing or not true/false, or if it is `false` and `SUPABASE_URL` or `SUPABASE_SECRET_KEY` is missing. |
| `backend/app/fake_repository.py` | Thread-safe in-memory version of the 4 Section 7 functions + `DatabaseError` (used when `USE_FAKE_DB=true`). |
| `backend/app/rate_limit.py` | Thread-safe 10 req/min/IP sliding-window limiter (`True-Client-IP` → first `X-Forwarded-For` → `request.client.host`). |
| `backend/app/main.py` | FastAPI app, `ALLOWED_ORIGINS` CORS, rate-limit middleware (inside CORS so `429` still includes CORS headers), and error handlers returning `{ "error": { "code", "message" } }` for every error. |
| `backend/app/routes.py` | All 5 endpoints (`GET /health`, `POST /projects/analyse`, `GET /projects/{id}`, `PATCH /projects/{id}`, `DELETE /projects/{id}`). Switches automatically to `app.db` when `USE_FAKE_DB=false`. |
| `backend/app/analysis/prompt.py` | System instruction + `<client_message>` data wrapper so client text is never treated as instructions. |
| `backend/app/analysis/gemini.py` | `google-genai` structured JSON call (`title`, `items`, `questions` all required), 30s timeout, `temperature=0.1` only for `gemini-1.5`/`2.0`/`2.5`, retries once → `AI_FAILED`, quota/429/503 → `AI_BUSY`. |
| `backend/app/analysis/quotes.py` | Normalizes case, whitespace, and curly/straight quotes & apostrophes; replaces with exact original slice; removes unmatched items and any question pointing to a removed, missing, or `confirmed` item; logs removals without logging message text. |
| `backend/app/analysis/vague.py` | Whole-word, case-insensitive check over the fixed vague-word list; adds `unclear`/`other` items with collision-free IDs for unquoted terms. |
| `backend/app/analysis/builder.py` | Deterministic brief, confirmed deliverable/feature checklist, long/short + all-clear mail drafts, checked title fallback, `i1`/`c1`/`q1` IDs, renumbered priorities, and UTC timestamps. |
| `backend/tests/test_api.py` | 20 pytest tests using a fake Gemini client and the in-memory database (no live calls). |
| `scripts/run_cases.py` | Manual script that runs every `*.json` file in `backend/tests/cases/` against the real Gemini API (UTF-8 output enabled for `₹`, Hindi, emoji). |
| `backend/requirements.txt` | `fastapi`, `uvicorn`, `pydantic`, `python-dotenv`, `google-genai`, `pytest`, `httpx`. |
| `backend/.env.example` | Template for the Gemini, CORS, Supabase and database test env vars. |
| `.gitignore` | Ignores `.env` and `.env.*` (keeps `.env.example`), Python/Node caches, IDE files. |

### Verified so far
- `cd backend && python -m pytest tests/test_api.py -v` → **20 passed**.
- `ruff check backend scripts` → **All checks passed**.
- `google-genai` schema conversion on `GeminiOutput` → `required: ['title', 'items', 'questions']`.
- **Not yet tested:** live Gemini call (add `GEMINI_MODEL` to `.env` first) and real Supabase DB (`USE_FAKE_DB=false`, waiting on your `backend/app/db/`).

### Note on the `stc` branch
Don't merge `origin/stc` on top of `aditya` / `main`. Branch `aditya` fixes several bugs from `stc` (vague-word ID collision, orphan/confirmed questions, partial Gemini schema, missing timestamps, `ProjectPatch` explicit `null`s, `422` Starlette compat, `429` CORS headers, thread safety) and omits `stc`'s unrelated `dealadvisor` `docker-compose.yml` and unused env vars.

---

## 2. Exact contract our backend expects from you

When `USE_FAKE_DB=false`, [routes.py](backend/app/routes.py) does this exact import:

```python
from app.db import errors as db_errors
from app.db import repository as db_repository
return db_repository, db_errors.DatabaseError
```

So your folder must provide:
- `backend/app/db/__init__.py`
- `backend/app/db/errors.py` — defines `class DatabaseError(Exception): ...`
- `backend/app/db/client.py` — Supabase connection using `SUPABASE_URL` and `SUPABASE_SECRET_KEY` (`sb_secret_...`, not the retired `service_role` key)
- `backend/app/db/repository.py` — these four exact functions using `Project` and `ProjectPatch` from `app.models`:

```python
def create_project(project: Project) -> Project: ...
def get_project(project_id: str) -> Project | None: ...
def update_project(project_id: str, patch: ProjectPatch) -> Project | None: ...
def delete_project(project_id: str) -> bool: ...
```

Behavior required by the API:
- **`create_project(project)`**: receives a `Project` with `id=None`, `saved=False`, and UTC `created_at`/`updated_at`. Insert the project, message, and items in **one transaction** (via Postgres `rpc`), then return a `Project` with the real UUID string `id`, `saved=True`, and DB `created_at`/`updated_at` (non-null `datetime`).
- **`get_project(project_id)`**: return `Project` with `saved=True` and `items` in original `position` order, or `None` if not found or if `project_id` is not a valid UUID.
- **`update_project(project_id, patch)`**: use `patch.model_dump(exclude_unset=True)` (explicit `null`s and evidence fields `original_message`, `items`, `vague_terms` are already rejected by `ProjectPatch`). Update only sent fields, bump `updated_at`, and return the full `Project`, or `None` if not found / invalid UUID.
- **`delete_project(project_id)`**: return `True` if deleted, `False` if not found / invalid UUID. Cascade delete its `messages` and `items`.
- **Errors**: raise `DatabaseError` (with no keys or internal details in the message) if Supabase cannot be reached or fails.
  - On `POST /projects/analyse`, `routes.py` catches any save failure, including a failed `app.db` import, and still returns `200` with `id: null, saved: false`.
  - On `GET`/`PATCH`/`DELETE`, `routes.py` catches `DatabaseError` and returns `500 SERVER_ERROR`.

### Enum / check constraints to mirror in SQL
- `status`: `'confirmed'`, `'unclear'`, `'missing'`
- `category`: `'deliverable'`, `'feature'`, `'design'`, `'content'`, `'deadline'`, `'budget'`, `'constraint'`, `'responsibility'`, `'other'`
- `quote`: non-null and non-blank when `status` is `'confirmed'` or `'unclear'`; `NULL` when `status` is `'missing'`
- `original_text`: 1 to 10,000 characters

---

## 3. Steps for Harshal

1. **Pull Aditya's branch `aditya`** (or `main` once merged).
2. **Don't edit Aditya's files** (`models.py`, `routes.py`, `main.py`, `config.py`, `fake_repository.py`, `rate_limit.py`, `analysis/`). One exception: add `supabase` to `backend/requirements.txt` (or coordinate with Aditya) when you add `client.py`.
3. **Copy the variables from `backend/.env.example`** into `backend/.env` and fill them in (never commit `.env`). BriefReady uses Supabase only; there is no local Postgres or Redis.
4. **Follow [Database_Prompt.md](Database_Prompt.md) steps 1–5:**
   - `supabase/migrations/` — `projects`, `messages`, `items` tables, constraints, FK indexes, `updated_at` trigger. The file is for a new, empty Supabase project: it stops without changing anything if a table or `set_updated_at()` already exists. Don't run it again on a project that already has the tables.
   - Enable RLS on all 3 tables with no policies. Grant select, insert, update and delete to `service_role` only; `anon` and `authenticated` get nothing.
   - Add Postgres `create_project` RPC function (single transaction); revoke execute from `public`, `anon`, `authenticated`.
   - Implement `backend/app/db/{client,errors,repository}.py`.
   - Add integration tests in `backend/tests/db/` against a separate **test** Supabase project, using `SUPABASE_TEST_URL`, `SUPABASE_TEST_SECRET_KEY` and `SUPABASE_TEST_PUBLISHABLE_KEY`. They skip if the test URL or secret key isn't set, and refuse to run if the test URL is the same project as `SUPABASE_URL`.
5. **Test end-to-end with `USE_FAKE_DB=false`:**
   ```powershell
   cd backend
   # Set GEMINI_API_KEY, GEMINI_MODEL, ALLOWED_ORIGINS, USE_FAKE_DB=false, SUPABASE_URL, SUPABASE_SECRET_KEY in .env
   uvicorn app.main:app --reload
   ```
   Open `http://127.0.0.1:8000/docs` and run: `POST /projects/analyse` → verify `saved: true` and real UUID → `GET /projects/{id}` → `PATCH /projects/{id}` (title only) → `DELETE /projects/{id}` → `GET` returns `404 NOT_FOUND`.
6. **Add the 10 test client messages (`backend/tests/cases/*.json`):**
   `scripts/run_cases.py` reads the `"message"` key from every `*.json` file in `backend/tests/cases/` (in sorted filename order). You can keep your expected checks in the same JSON file:
   ```json
   {
     "name": "restaurant_example",
     "message": "Build a modern website for my restaurant quickly. Customers should be able to order food online. I will provide the photos.",
     "must_confirm": ["restaurant website", "order food online", "provides the photos"],
     "must_be_unclear": ["modern", "quickly"],
     "must_not_appear": []
   }
   ```
   Then run from the repo root with Aditya:
   ```powershell
   python scripts/run_cases.py
   ```
   Record pass/fail results for Round 2 testing evidence.
7. **Deploy on Render:**
   - **Root Directory:** `backend`
   - **Build Command:** `pip install -r requirements.txt`
   - **Start Command:**
     ```bash
     uvicorn app.main:app --host 0.0.0.0 --port $PORT --proxy-headers --forwarded-allow-ips="*"
     ```
     (`--proxy-headers` and `--forwarded-allow-ips="*"` are required so rate limiting sees each user's real IP behind Render's proxy.)
   - **Health Check Path:** `/health` (expects `200` `{"status": "ok"}`)
   - **Environment Variables:** `GEMINI_API_KEY`, `GEMINI_MODEL`, `ALLOWED_ORIGINS` (Aryan's Vercel URL, comma-separated if multiple), `USE_FAKE_DB=false`, `SUPABASE_URL`, `SUPABASE_SECRET_KEY`. The app won't start if one of the last three is missing. Don't add the `SUPABASE_TEST_*` variables here.
   - **Confirm DB connection on live URL:** `POST /projects/analyse` with the restaurant example returns `saved: true` and a UUID, and `GET /projects/{id}` still returns it after a moment.

## 4. Quick reminders
- Run Aditya's unit tests any time without touching Supabase or Gemini:
  ```powershell
  cd backend
  python -m pytest tests/test_api.py -v
  ```
- Never commit `.env` or paste keys into logs or error messages.
- Don't commit a `service_role` key — use the new `sb_secret_...` secret key.
