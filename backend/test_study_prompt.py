"""
StudySphere Study Prompt Generator Automated Test Suite
Run: python test_study_prompt.py
"""

import os
import sys
import time
from unittest.mock import MagicMock, patch

# Add parent directory to path so app imports work cleanly
sys.path.insert(0, os.path.abspath(os.path.dirname(__file__)))

from fastapi.testclient import TestClient
from app.main import app
from app.db.database import SessionLocal
from app.db import models

client = TestClient(app)

results = {
    "passed": [],
    "failed": []
}

def log_pass(name):
    print(f"  [PASS] {name}")
    results["passed"].append(name)

def log_fail(name, err):
    print(f"  [FAIL] {name}: {err}")
    results["failed"].append((name, str(err)))

def run_test(name, fn):
    try:
        fn()
        log_pass(name)
    except AssertionError as e:
        log_fail(name, f"AssertionError: {e}")
    except Exception as e:
        log_fail(name, f"{type(e).__name__}: {e}")


def main():
    print("=" * 60)
    print("STUDYSPHERE STUDY PROMPT GENERATOR TEST SUITE")
    print("=" * 60)

    # Setup User and Auth
    timestamp = int(time.time() * 1000)
    user_email = f"prompt_tester_{timestamp}@example.com"
    password = "TestPassword123!"

    # Register
    res_reg = client.post("/api/v1/auth/register", json={
        "name": "Prompt Tester",
        "email": user_email,
        "password": password
    })
    assert res_reg.status_code == 201, f"Reg failed: {res_reg.text}"

    # Login
    res_log = client.post("/api/v1/auth/login", json={
        "email": user_email,
        "password": password
    })
    assert res_log.status_code == 200, f"Login failed: {res_log.text}"
    token = res_log.json()["data"]["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    db = SessionLocal()
    
    # 1. Unauthenticated test
    def test_unauth():
        res = client.post("/api/v1/resources/1/study-prompt")
        assert res.status_code == 401, f"Expected 401, got {res.status_code}"
    run_test("POST /resources/{id}/study-prompt (Unauthenticated)", test_unauth)

    # 2. Nonexistent Resource test
    def test_nonexistent():
        res = client.post("/api/v1/resources/999999/study-prompt", headers=headers)
        assert res.status_code == 404, f"Expected 404, got {res.status_code}"
        assert res.json()["detail"] == "Resource not found."
    run_test("POST /resources/{id}/study-prompt (Nonexistent resource)", test_nonexistent)

    # 3. Empty text resource test
    # Create an empty resource
    empty_res = models.Resource(
        uploader_id=1,  # arbitrary
        title="Empty PDF",
        file_name="empty.pdf",
        file_path="empty.pdf",
        file_type="application/pdf",
        subject="None",
        extracted_text="",
    )
    db.add(empty_res)
    db.commit()
    db.refresh(empty_res)

    def test_empty_text():
        res = client.post(f"/api/v1/resources/{empty_res.id}/study-prompt", headers=headers)
        assert res.status_code == 422, f"Expected 422, got {res.status_code}"
        assert "no extracted text" in res.json()["detail"].lower()
    run_test("POST /resources/{id}/study-prompt (Empty extracted text)", test_empty_text)

    # 4. Prompt generation with missing API key
    with patch("app.core.config.settings.LLM_API_KEY", ""):
        def test_missing_api_key():
            text_res = models.Resource(
                uploader_id=1,
                title="Chemistry PDF",
                file_name="chem.pdf",
                file_path="chem.pdf",
                file_type="application/pdf",
                subject="Chemistry",
                extracted_text="Chemistry text content.",
            )
            db.add(text_res)
            db.commit()
            db.refresh(text_res)

            res = client.post(f"/api/v1/resources/{text_res.id}/study-prompt", headers=headers)
            assert res.status_code == 503, f"Expected 503, got {res.status_code}"
            assert "not configured" in res.json()["detail"].lower()
        run_test("POST /resources/{id}/study-prompt (Missing API Key)", test_missing_api_key)

    # 5. GenerativeModel error handles gracefully with 503 (no mock response bypass)
    @patch("google.generativeai.GenerativeModel")
    def test_gemini_api_failure(mock_gen_model):
        text_res = models.Resource(
            uploader_id=1,
            title="Physics PDF",
            file_name="physics.pdf",
            file_path="physics.pdf",
            file_type="application/pdf",
            subject="Physics",
            extracted_text="Physics text content.",
        )
        db.add(text_res)
        db.commit()
        db.refresh(text_res)

        mock_instance = MagicMock()
        mock_instance.generate_content.side_effect = Exception("Google Quota Exceeded")
        mock_gen_model.return_value = mock_instance

        with patch("app.core.config.settings.LLM_API_KEY", "dummy-key"):
            res = client.post(f"/api/v1/resources/{text_res.id}/study-prompt", headers=headers)
            assert res.status_code == 503, f"Expected 503, got {res.status_code}"
            assert "ai provider encountered an error" in res.json()["detail"].lower()
    
    run_test("POST /resources/{id}/study-prompt (Gemini API Failure)", lambda: test_gemini_api_failure())

    # 6. Small document uses full text directly
    @patch("google.generativeai.GenerativeModel")
    def test_small_document(mock_gen_model):
        small_res = models.Resource(
            uploader_id=1,
            title="Small Bio PDF",
            file_name="bio.pdf",
            file_path="bio.pdf",
            file_type="application/pdf",
            subject="Biology",
            extracted_text="Cell biology is the study of cell structure and function.",
        )
        db.add(small_res)
        db.commit()
        db.refresh(small_res)

        mock_instance = MagicMock()
        mock_response = MagicMock()
        mock_response.text = "Generated Custom AI Prompt for Small Bio PDF"
        mock_instance.generate_content.return_value = mock_response
        mock_gen_model.return_value = mock_instance

        with patch("app.core.config.settings.LLM_API_KEY", "dummy-key"):
            res = client.post(f"/api/v1/resources/{small_res.id}/study-prompt", headers=headers)
            assert res.status_code == 200, f"Expected 200, got {res.status_code}"
            data = res.json()
            assert data["resource_id"] == small_res.id
            assert data["title"] == "Small Bio PDF"
            assert data["prompt"] == "Generated Custom AI Prompt for Small Bio PDF"
            assert data["character_count"] == len(data["prompt"])

            # Verify it called generate_content exactly once
            mock_instance.generate_content.assert_called_once()
            called_arg = mock_instance.generate_content.call_args[0][0]
            assert "Small Bio PDF" in called_arg
            assert "Cell biology is the study" in called_arg

    run_test("POST /resources/{id}/study-prompt (Small Document Flow)", lambda: test_small_document())

    # 7. Large document handles chunked summarization
    @patch("google.generativeai.GenerativeModel")
    def test_large_document(mock_gen_model):
        large_text = "This is chemistry chapter text. " * 3000  # ~96k characters
        large_res = models.Resource(
            uploader_id=1,
            title="Large Chem PDF",
            file_name="chem_large.pdf",
            file_path="chem_large.pdf",
            file_type="application/pdf",
            subject="Chemistry",
            extracted_text=large_text,
        )
        db.add(large_res)
        db.commit()
        db.refresh(large_res)

        mock_instance = MagicMock()
        mock_summary = MagicMock()
        mock_summary.text = "Section Summary Text"
        mock_final = MagicMock()
        mock_final.text = "Final Master Study Prompt for Large Chem Document"
        
        def generate_content_side_effect(prompt):
            if "MASTER STUDY PROMPT" in prompt or "ROLE" in prompt:
                return mock_final
            return mock_summary
        mock_instance.generate_content.side_effect = generate_content_side_effect
        mock_gen_model.return_value = mock_instance

        with patch("app.core.config.settings.LLM_API_KEY", "dummy-key"):
            res = client.post(f"/api/v1/resources/{large_res.id}/study-prompt", headers=headers)
            assert res.status_code == 200, f"Expected 200, got {res.status_code}"
            data = res.json()
            assert data["prompt"] == "Final Master Study Prompt for Large Chem Document"
            
            assert mock_instance.generate_content.call_count >= 3

    run_test("POST /resources/{id}/study-prompt (Large Document Flow)", lambda: test_large_document())

    db.close()

    # Summary
    print("\n" + "=" * 60)
    print(f"TEST RESULTS: {len(results['passed'])} Passed, {len(results['failed'])} Failed")
    print("=" * 60)
    if results["failed"]:
        sys.exit(1)
    else:
        sys.exit(0)

if __name__ == "__main__":
    main()
