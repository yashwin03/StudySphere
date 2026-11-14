"""
StudySphere Study Notes Upgraded Features (Pinning & Tags) Automated Test Suite
Run: python test_notes_upgrade.py
"""

import os
import sys
import time
from datetime import datetime, timedelta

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
    print("STUDYSPHERE STUDY NOTES UPGRADE TEST SUITE")
    print("=" * 60)

    # Setup User and Auth
    timestamp = int(time.time() * 1000)
    user_email = f"note_upgrader_{timestamp}@example.com"
    password = "TestPassword123!"

    # Register
    res_reg = client.post("/api/v1/auth/register", json={
        "name": "Note Upgrader",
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

    # 1. Create note with tags and pinned
    def test_create_note_with_tags_and_pinned():
        payload = {
            "title": "DBMS Transaction ACID",
            "content": "Atomicity, Consistency, Isolation, Durability details.",
            "pinned": True,
            "tags": ["DBMS", "Exam Prep", "Important"],
        }
        res = client.post("/api/v1/study-notes/", json=payload, headers=headers)
        assert res.status_code == 201, f"Expected 201, got {res.status_code} - {res.text}"
        data = res.json()
        assert data["pinned"] is True
        assert data["tags"] == ["DBMS", "Exam Prep", "Important"]
        assert data["title"] == "DBMS Transaction ACID"
    run_test("Create note with tags and pinned=True", test_create_note_with_tags_and_pinned)

    # 2. Create note cleans tags (whitespaces, empty tags)
    def test_create_note_cleans_tags():
        payload = {
            "title": "Operating Systems",
            "content": "Schedules and processes detail.",
            "tags": ["  OS  ", "", "Process Control Block ", "  "],
        }
        res = client.post("/api/v1/study-notes/", json=payload, headers=headers)
        assert res.status_code == 201
        data = res.json()
        assert data["tags"] == ["OS", "Process Control Block"]
    run_test("Create note cleans empty/whitespace tags", test_create_note_cleans_tags)

    # 3. Update note pinned and tags
    def test_update_note_pinned_and_tags():
        # First retrieve the test user object
        user = db.query(models.User).filter(models.User.email == user_email).first()
        assert user is not None

        note = models.StudyNote(
            user_id=user.id,
            title="Original Title",
            content="Original content body.",
            pinned=False,
            tags='["DBMS"]',
        )
        db.add(note)
        db.commit()
        db.refresh(note)

        payload = {
            "pinned": True,
            "tags": ["DBMS", "Final Year"],
        }
        res = client.patch(f"/api/v1/study-notes/{note.id}", json=payload, headers=headers)
        assert res.status_code == 200, f"Expected 200, got {res.status_code} - {res.text}"
        data = res.json()
        assert data["pinned"] is True
        assert data["tags"] == ["DBMS", "Final Year"]
    run_test("Update note pinned state and tags list", test_update_note_pinned_and_tags)

    # 4. Update note clear tags (tags = [])
    def test_update_note_clear_tags():
        user = db.query(models.User).filter(models.User.email == user_email).first()
        note = models.StudyNote(
            user_id=user.id,
            title="Title",
            content="Content body.",
            pinned=False,
            tags='["To Delete"]',
        )
        db.add(note)
        db.commit()
        db.refresh(note)

        payload = {"tags": []}
        res = client.patch(f"/api/v1/study-notes/{note.id}", json=payload, headers=headers)
        assert res.status_code == 200
        data = res.json()
        assert data["tags"] is None
    run_test("Update note to clear all tags (empty list)", test_update_note_clear_tags)

    # 5. List notes ordered pinned first, then by updated_at descending
    def test_list_notes_ordering():
        user = db.query(models.User).filter(models.User.email == user_email).first()
        
        # Clear existing notes for this user to make assertion clean
        db.query(models.StudyNote).filter(models.StudyNote.user_id == user.id).delete()
        db.commit()

        note_unpinned = models.StudyNote(
            user_id=user.id,
            title="Unpinned note",
            content="Unpinned content",
            pinned=False,
            created_at=datetime.utcnow() - timedelta(minutes=10),
            updated_at=datetime.utcnow() - timedelta(minutes=10),
        )
        note_pinned_old = models.StudyNote(
            user_id=user.id,
            title="Pinned note old",
            content="Pinned old content",
            pinned=True,
            created_at=datetime.utcnow() - timedelta(minutes=5),
            updated_at=datetime.utcnow() - timedelta(minutes=5),
        )
        note_pinned_new = models.StudyNote(
            user_id=user.id,
            title="Pinned note new",
            content="Pinned new content",
            pinned=True,
            created_at=datetime.utcnow(),
            updated_at=datetime.utcnow(),
        )

        db.add_all([note_unpinned, note_pinned_old, note_pinned_new])
        db.commit()

        res = client.get("/api/v1/study-notes/", headers=headers)
        assert res.status_code == 200
        data = res.json()
        
        assert len(data) == 3
        # First should be the newest pinned note
        assert data[0]["title"] == "Pinned note new"
        # Second should be the older pinned note
        assert data[1]["title"] == "Pinned note old"
        # Third should be the unpinned note
        assert data[2]["title"] == "Unpinned note"
    run_test("List notes ordering (pinned first, then updated_at desc)", test_list_notes_ordering)

    # 6. List notes filtering by pinned
    def test_list_notes_pinned_filter():
        res = client.get("/api/v1/study-notes/?pinned=true", headers=headers)
        assert res.status_code == 200
        data = res.json()
        assert len(data) == 2
        assert all(n["pinned"] is True for n in data)

        res = client.get("/api/v1/study-notes/?pinned=false", headers=headers)
        assert res.status_code == 200
        data = res.json()
        assert len(data) == 1
        assert data[0]["pinned"] is False
    run_test("List notes filtering by pinned=true/false", test_list_notes_pinned_filter)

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
