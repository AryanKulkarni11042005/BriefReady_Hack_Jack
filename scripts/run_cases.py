"""Run client messages in backend/tests/cases/ against the real Gemini API."""

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BACKEND_DIR = ROOT / "backend"
sys.path.insert(0, str(BACKEND_DIR))

from app.analysis.builder import build_project  # noqa: E402
from app.analysis.gemini import AIBusyError, AIFailedError, analyse_with_gemini  # noqa: E402
from app.analysis.quotes import verify_quotes  # noqa: E402
from app.analysis.vague import detect_vague_terms  # noqa: E402
from app.config import get_settings  # noqa: E402


def main() -> None:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")

    cases_dir = BACKEND_DIR / "tests" / "cases"
    if not cases_dir.exists():
        print(f"No cases directory found at {cases_dir}")
        return

    files = sorted(cases_dir.glob("*.json"))
    if not files:
        print(f"No JSON case files found in {cases_dir}")
        return

    settings = get_settings()
    for case_file in files:
        data = json.loads(case_file.read_text(encoding="utf-8"))
        message = data.get("message", "")
        print(f"\n=== {case_file.name} ===")
        try:
            analysis = analyse_with_gemini(message, settings)
            if not analysis.items:
                print("Result: NO_REQUIREMENTS_FOUND (0 items)")
                continue
            items, questions = verify_quotes(message, analysis.items, analysis.questions)
            if not items:
                analysis = analyse_with_gemini(message, settings)
                if not analysis.items:
                    print("Result: AI_FAILED (retry returned 0 items)")
                    continue
                items, questions = verify_quotes(
                    message, analysis.items, analysis.questions
                )
                if not items:
                    print("Result: AI_FAILED (no quotes verified after retry)")
                    continue
            vague_terms, all_items = detect_vague_terms(message, items)
            project = build_project(
                message, analysis.title, all_items, vague_terms, questions
            )
            print(
                json.dumps(
                    project.model_dump(mode="json"), indent=2, ensure_ascii=False
                )
            )
        except (AIBusyError, AIFailedError) as exc:
            print(f"Error ({type(exc).__name__}): {exc}")


if __name__ == "__main__":
    main()
