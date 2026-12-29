"""Run client messages through the real AI, with the same steps as the API.

Nothing is saved. Without arguments it runs every file in backend/tests/cases/:
    python scripts/run_cases.py
    python scripts/run_cases.py "Build me a website" "hello"
"""

import json
import logging
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BACKEND_DIR = ROOT / "backend"
sys.path.insert(0, str(BACKEND_DIR))

from app.analysis.common import AIBusyError, AIFailedError  # noqa: E402
from app.config import get_settings  # noqa: E402
from app.routes import AppError, run_analysis  # noqa: E402


def load_cases() -> list[tuple[str, str]]:
    if len(sys.argv) > 1:
        return [(message, message) for message in sys.argv[1:]]
    files = sorted((BACKEND_DIR / "tests" / "cases").glob("*.json"))
    return [
        (f.name, json.loads(f.read_text(encoding="utf-8")).get("message", ""))
        for f in files
    ]


def main() -> None:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    # Shows which provider answered.
    logging.basicConfig(level=logging.WARNING, stream=sys.stdout, format="%(message)s")
    logging.getLogger("uvicorn.error").setLevel(logging.INFO)

    settings = get_settings()
    for name, message in load_cases():
        print(f"\n=== {name} ===")
        try:
            project = run_analysis(message, settings)
            print(
                json.dumps(
                    project.model_dump(mode="json"), indent=2, ensure_ascii=False
                )
            )
        except AppError as exc:
            print(f"Result: {exc.code.value}")
        except (AIBusyError, AIFailedError) as exc:
            print(f"Error ({type(exc).__name__}): {exc}")


if __name__ == "__main__":
    main()
