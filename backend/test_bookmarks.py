"""
StudySphere Phase 12 Automated Test Suite: Resource Bookmarks & File Download
Run: python test_bookmarks.py
"""

import sys
import os
import io
import time
from fastapi.testclient import TestClient

# Add parent directory to path so app imports work cleanly
sys.path.insert(0, os.path.abspath(os.path.dirname(__file__)))

from app.main import app


def make_pdf(text: str) -> bytes:
    """Build a small, valid one-page PDF (only real PDFs can be uploaded)."""
    import fitz

    doc = fitz.open()
    doc.new_page().insert_text((72, 72), text)
    data = doc.tobytes()
    doc.close()
    return data
from app.db.database import SessionLocal, engine
from app.db import models

client = TestClient(app)

def run_tests():
    print("=" * 60)
    print("STUDYSPHERE BOOKMARKS & FILE DOWNLOAD TEST SUITE (PHASE 12)")
    print("=" * 60)

    # 1. Setup unique test users and auth headers
    timestamp = int(time.time() * 1000)
    user_a_email = f"bookmark_user_a_{timestamp}@example.com"
    user_b_email = f"bookmark_user_b_{timestamp}@example.com"
    password = "TestPassword123!"

    # Register User A
    res_reg_a = client.post("/api/v1/auth/register", json={
        "name": "Bookmark Tester A",
        "email": user_a_email,
        "password": password
    })
    assert res_reg_a.status_code == 201, f"User A registration failed: {res_reg_a.text}"

    # Login User A
    res_log_a = client.post("/api/v1/auth/login", json={
        "email": user_a_email,
        "password": password
    })
    assert res_log_a.status_code == 200, f"User A login failed: {res_log_a.text}"
    token_a = res_log_a.json()["data"]["access_token"]
    headers_a = {"Authorization": f"Bearer {token_a}"}

    # Register User B
    res_reg_b = client.post("/api/v1/auth/register", json={
        "name": "Bookmark Tester B",
        "email": user_b_email,
        "password": password
    })
    assert res_reg_b.status_code == 201, f"User B registration failed: {res_reg_b.text}"

    # Login User B
    res_log_b = client.post("/api/v1/auth/login", json={
        "email": user_b_email,
        "password": password
    })
    assert res_log_b.status_code == 200, f"User B login failed: {res_log_b.text}"
    token_b = res_log_b.json()["data"]["access_token"]
    headers_b = {"Authorization": f"Bearer {token_b}"}

    # 2. Upload a sample resource under User A
    dummy_file_content = make_pdf("Comprehensive guide to 1NF, 2NF, 3NF and BCNF database normalization.")
    res_upload = client.post(
        "/api/v1/resources/",
        headers=headers_a,
        data={
            "title": "DBMS Normalization Notes",
            "description": "Comprehensive guide to 1NF, 2NF, 3NF and BCNF",
            "subject": "Database Management Systems",
            "semester": 4,
            "branch": "Computer Science"
        },
        files={"file": ("normalization_notes.pdf", dummy_file_content, "application/pdf")}
    )
    assert res_upload.status_code == 201, f"Resource upload failed: {res_upload.text}"
    resource = res_upload.json()
    resource_id = resource["id"]
    print(f"  [PASS] Uploaded test resource #{resource_id}")

    # Uploads with the same display name have independent contents and owners.
    second_document = make_pdf("Second document")
    duplicate_name = client.post(
        "/api/v1/resources/", headers=headers_b, data={"title": "Different notes"},
        files={"file": ("normalization_notes.pdf", second_document, "application/pdf")},
    )
    assert duplicate_name.status_code == 201
    second_id = duplicate_name.json()["id"]
    assert client.patch(f"/api/v1/resources/{resource_id}", headers=headers_b, data={"title": "Changed"}).status_code == 404
    assert client.delete(f"/api/v1/resources/{resource_id}", headers=headers_b).status_code == 404
    assert client.get(f"/api/v1/resources/{second_id}/download", headers=headers_b).content == second_document
    assert client.delete(f"/api/v1/resources/{second_id}", headers=headers_b).status_code == 200

    # TEST 1: Unauthenticated bookmark requests -> 401
    res_unauth_add = client.post(f"/api/v1/bookmarks/?resource_id={resource_id}")
    assert res_unauth_add.status_code == 401, f"Expected 401, got {res_unauth_add.status_code}"

    res_unauth_list = client.get("/api/v1/bookmarks/")
    assert res_unauth_list.status_code == 401, f"Expected 401, got {res_unauth_list.status_code}"

    res_unauth_del = client.delete(f"/api/v1/bookmarks/{resource_id}")
    assert res_unauth_del.status_code == 401, f"Expected 401, got {res_unauth_del.status_code}"
    print("  [PASS] Test 1: Unauthenticated bookmark requests rejected with 401")

    # TEST 2: Authenticated bookmark creation
    res_add_a = client.post(f"/api/v1/bookmarks/?resource_id={resource_id}", headers=headers_a)
    assert res_add_a.status_code == 200, f"Failed to add bookmark: {res_add_a.text}"
    data_add_a = res_add_a.json()
    assert data_add_a["is_bookmarked"] is True
    assert data_add_a["resource_id"] == resource_id
    print("  [PASS] Test 2: Authenticated bookmark creation succeeded")

    # TEST 3: Duplicate bookmark is idempotent -> 200
    res_add_dup = client.post(f"/api/v1/bookmarks/?resource_id={resource_id}", headers=headers_a)
    assert res_add_dup.status_code == 200, f"Duplicate bookmark failed: {res_add_dup.text}"
    assert res_add_dup.json()["is_bookmarked"] is True
    print("  [PASS] Test 3: Duplicate bookmark request is idempotent (200)")

    # TEST 4: Bookmark appears in User A's bookmark list
    res_list_a = client.get("/api/v1/bookmarks/", headers=headers_a)
    assert res_list_a.status_code == 200, f"List bookmarks failed: {res_list_a.text}"
    list_a = res_list_a.json()
    assert any(r["id"] == resource_id for r in list_a), "Bookmarked resource missing from list"

    res_ids_a = client.get("/api/v1/bookmarks/ids", headers=headers_a)
    assert res_ids_a.status_code == 200
    assert resource_id in res_ids_a.json()["bookmarked_ids"]
    print("  [PASS] Test 4: Bookmark appears in list and IDs response")

    # TEST 5: Bookmark status retrieval
    res_status_a = client.get(f"/api/v1/bookmarks/status/{resource_id}", headers=headers_a)
    assert res_status_a.status_code == 200
    assert res_status_a.json()["is_bookmarked"] is True
    print("  [PASS] Test 5: Bookmark status check returned is_bookmarked=True")

    # TEST 8: User A cannot leak bookmarks to User B
    res_list_b = client.get("/api/v1/bookmarks/", headers=headers_b)
    assert res_list_b.status_code == 200
    assert not any(r["id"] == resource_id for r in res_list_b.json()), "User B should not see User A's bookmarks"

    res_status_b = client.get(f"/api/v1/bookmarks/status/{resource_id}", headers=headers_b)
    assert res_status_b.status_code == 200
    assert res_status_b.json()["is_bookmarked"] is False

    res_del_b = client.delete(f"/api/v1/bookmarks/{resource_id}", headers=headers_b)
    assert res_del_b.status_code == 404, f"User B should not be able to delete User A's bookmark (got {res_del_b.status_code})"
    print("  [PASS] Test 8: User isolation verified (User B cannot view or delete User A's bookmark)")

    # TEST 10: Bookmarking non-existent resource -> 404
    res_bad_bm = client.post("/api/v1/bookmarks/?resource_id=9999999", headers=headers_a)
    assert res_bad_bm.status_code == 404, f"Expected 404 for non-existent resource bookmark, got {res_bad_bm.status_code}"
    print("  [PASS] Test 10: Bookmarking non-existent resource returned 404")

    # TEST 11: Download requires authentication -> 401
    res_unauth_dl = client.get(f"/api/v1/resources/{resource_id}/download")
    assert res_unauth_dl.status_code == 401, f"Expected 401 for unauthenticated download, got {res_unauth_dl.status_code}"
    print("  [PASS] Test 11: Unauthenticated download request rejected with 401")

    # TEST 12: Valid authenticated download returns the correct file
    res_dl_a = client.get(f"/api/v1/resources/{resource_id}/download", headers=headers_a)
    assert res_dl_a.status_code == 200, f"Download failed: {res_dl_a.text}"
    assert res_dl_a.content == dummy_file_content, "Downloaded content does not match original file"
    assert "Content-Disposition" in res_dl_a.headers
    assert "attachment;" in res_dl_a.headers["Content-Disposition"]
    assert "normalization_notes.pdf" in res_dl_a.headers["Content-Disposition"]
    print("  [PASS] Test 12: Authenticated download returned exact file bytes and attachment header")

    # TEST 12b: Valid authenticated inline preview stream returns inline disposition
    res_inline_a = client.get(f"/api/v1/resources/{resource_id}/download?inline=true", headers=headers_a)
    assert res_inline_a.status_code == 200, f"Inline stream failed: {res_inline_a.text}"
    assert res_inline_a.content == dummy_file_content, "Inline stream content does not match original file"
    assert "inline;" in res_inline_a.headers.get("Content-Disposition", "")
    print("  [PASS] Test 12b: Authenticated inline preview returned exact file bytes and inline disposition")

    # TEST 13: Invalid / non-existent resource download -> 404
    res_bad_dl = client.get("/api/v1/resources/9999999/download", headers=headers_a)
    assert res_bad_dl.status_code == 404, f"Expected 404 for invalid download, got {res_bad_dl.status_code}"
    print("  [PASS] Test 13: Invalid resource download returned 404")

    # TEST 6 & 7: Bookmark removal
    res_rm_a = client.delete(f"/api/v1/bookmarks/{resource_id}", headers=headers_a)
    assert res_rm_a.status_code == 200, f"Failed to remove bookmark: {res_rm_a.text}"
    assert res_rm_a.json()["is_bookmarked"] is False

    res_list_after = client.get("/api/v1/bookmarks/", headers=headers_a)
    assert not any(r["id"] == resource_id for r in res_list_after.json()), "Removed bookmark still in list"

    res_status_after = client.get(f"/api/v1/bookmarks/status/{resource_id}", headers=headers_a)
    assert res_status_after.json()["is_bookmarked"] is False
    print("  [PASS] Test 6 & 7: Bookmark removal succeeded and verified")

    # TEST 9: Deleted resource cascades / removes its bookmark
    # Bookmark resource again first
    client.post(f"/api/v1/bookmarks/?resource_id={resource_id}", headers=headers_a)
    assert client.get(f"/api/v1/bookmarks/status/{resource_id}", headers=headers_a).json()["is_bookmarked"] is True

    # Delete resource
    res_del_res = client.delete(f"/api/v1/resources/{resource_id}", headers=headers_a)
    assert res_del_res.status_code == 200, f"Delete resource failed: {res_del_res.text}"

    # Verify bookmark is automatically gone
    res_list_post_del = client.get("/api/v1/bookmarks/", headers=headers_a)
    assert not any(r["id"] == resource_id for r in res_list_post_del.json()), "Cascade delete failed: bookmark survived resource deletion"
    print("  [PASS] Test 9: Resource deletion CASCADE removed all associated bookmarks")

    # TEST 15-20: System Regression Checks
    res_list_all = client.get("/api/v1/resources/", headers=headers_a)
    assert res_list_all.status_code == 200

    res_conv_list = client.get("/api/v1/conversations/", headers=headers_a)
    assert res_conv_list.status_code == 200

    res_search = client.post("/api/v1/search/", headers=headers_a, json={"query": "database", "top_k": 3})
    assert res_search.status_code == 200

    res_notes = client.get("/api/v1/study-notes/", headers=headers_a)
    assert res_notes.status_code == 200
    print("  [PASS] Test 15-20: Regression checks (resources, conversations, search, study notes) all passed (200)")

    print("=" * 60)
    print("ALL PHASE 12 BOOKMARK & DOWNLOAD TESTS PASSED SUCCESSFULLY! [PASSED]")
    print("=" * 60)

if __name__ == "__main__":
    run_tests()
