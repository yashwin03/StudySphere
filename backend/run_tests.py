import os
from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory


BACKEND = Path(__file__).resolve().parent
SUITES = (
    "test_auth_flow.py",
    "test_upload_e2e.py",
    "test_study_notes.py",
    "test_notes_upgrade.py",
    "test_bookmarks.py",
    "test_study_prompt.py",
    "test_complete_student_journey.py",
    "test_regressions.py",
)


def main():
    with TemporaryDirectory(prefix="studysphere-tests-") as directory:
        workspace = Path(directory)
        shutil.copy2(BACKEND / "test_upload.pdf", workspace)
        env = {
            **os.environ,
            "DATABASE_URL": f"sqlite:///{workspace / 'tests.db'}",
            "VECTOR_STORE_DIR": str(workspace / "vector_store"),
            "JWT_SECRET": "isolated-test-secret",
            "LLM_API_KEY": "",
        }
        failures = []
        for suite in SUITES:
            result = subprocess.run([sys.executable, BACKEND / suite], env=env, cwd=workspace)
            if result.returncode:
                failures.append(suite)
        if failures:
            print("Failed suites:", ", ".join(failures))
        return bool(failures)


if __name__ == "__main__":
    sys.exit(main())
