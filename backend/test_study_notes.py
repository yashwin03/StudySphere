import io
import sys
import os
import time
from fastapi.testclient import TestClient

# Add parent directory to path so app imports work cleanly
sys.path.insert(0, os.path.abspath(os.path.dirname(__file__)))

from app.main import app

client = TestClient(app)

class TestClientSession:
    def __init__(self, c):
        self.c = c
    def get(self, url, headers=None, **kwargs):
        path = url.replace("http://localhost:8000", "")
        return self.c.get(path, headers=headers, **kwargs)
    def post(self, url, headers=None, json=None, data=None, files=None, **kwargs):
        path = url.replace("http://localhost:8000", "")
        return self.c.post(path, headers=headers, json=json, data=data, files=files, **kwargs)
    def patch(self, url, headers=None, json=None, **kwargs):
        path = url.replace("http://localhost:8000", "")
        return self.c.patch(path, headers=headers, json=json, **kwargs)
    def put(self, url, headers=None, json=None, **kwargs):
        path = url.replace("http://localhost:8000", "")
        return self.c.put(path, headers=headers, json=json, **kwargs)
    def delete(self, url, headers=None, **kwargs):
        path = url.replace("http://localhost:8000", "")
        return self.c.delete(path, headers=headers, **kwargs)

requests = TestClientSession(client)

BASE = "http://localhost:8000"
API = f"{BASE}/api/v1"

results = {
    "passed": [],
    "failed": []
}

def log_pass(name, detail=""):
    print(f"  [PASS] {name}" + (f" - {detail}" if detail else ""))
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

print("==================================================")
print("STUDYSPHERE STUDY NOTES AUTOMATED TEST SUITE")
print("==================================================")

# ---------------------------------------------------------------------------
# Setup Users & Existing Resource Reference
# ---------------------------------------------------------------------------
ts = int(time.time())

# User A
user_a_email = f"notes_fast_a_{ts}@studysphere.dev"
user_a_pass = "NotesPass123!"
requests.post(f"{API}/auth/register", json={"name": "Fast Note Taker A", "email": user_a_email, "password": user_a_pass})
token_a = requests.post(f"{API}/auth/login", json={"email": user_a_email, "password": user_a_pass}).json()["data"]["access_token"]
headers_a = {"Authorization": f"Bearer {token_a}"}

# User B
user_b_email = f"notes_fast_b_{ts}@studysphere.dev"
user_b_pass = "NotesPass123!"
requests.post(f"{API}/auth/register", json={"name": "Fast Note Taker B", "email": user_b_email, "password": user_b_pass})
token_b = requests.post(f"{API}/auth/login", json={"email": user_b_email, "password": user_b_pass}).json()["data"]["access_token"]
headers_b = {"Authorization": f"Bearer {token_b}"}

# Get an existing resource ID if available, or create conversation for general mode
resources_res = requests.get(f"{API}/resources/", headers=headers_a)
existing_resources = resources_res.json() if resources_res.status_code == 200 else []
resource_id = existing_resources[0]["id"] if len(existing_resources) > 0 else None

# Create conversation for User A
conv_res = requests.post(f"{API}/conversations/", headers=headers_a, json={"resource_id": resource_id})
conv_id = conv_res.json()["id"]

note_a_id = None

# ---------------------------------------------------------------------------
# Test 1 & 2: Unauthenticated Requests Rejected (401)
# ---------------------------------------------------------------------------
def test_1_unauth_rejected():
    r_create = requests.post(f"{API}/study-notes/", json={"content": "Unauth note"})
    assert r_create.status_code == 401, f"Expected 401, got {r_create.status_code}"

    r_list = requests.get(f"{API}/study-notes/")
    assert r_list.status_code == 401, f"Expected 401, got {r_list.status_code}"

run_test("Test 1 & 2: Unauthenticated Note Create and List Rejected with 401", test_1_unauth_rejected)

# ---------------------------------------------------------------------------
# Test 3 & 4: Authenticated Creation & Retrieval
# ---------------------------------------------------------------------------
def test_3_create_retrieval():
    global note_a_id

    r_create = requests.post(
        f"{API}/study-notes/",
        headers=headers_a,
        json={"title": "My First Note", "content": "Database 1NF requires atomic values."}
    )
    assert r_create.status_code == 201, f"Expected 201, got {r_create.status_code} {r_create.text}"
    data = r_create.json()
    assert data["title"] == "My First Note"
    assert data["content"] == "Database 1NF requires atomic values."
    note_a_id = data["id"]

    r_get = requests.get(f"{API}/study-notes/{note_a_id}", headers=headers_a)
    assert r_get.status_code == 200, f"Expected 200, got {r_get.status_code}"
    assert r_get.json()["id"] == note_a_id

run_test("Test 3 & 4: Authenticated Note Creation & Single Note Retrieval", test_3_create_retrieval)

# ---------------------------------------------------------------------------
# Test 5-8: User Isolation & Cross-User Security (403/404)
# ---------------------------------------------------------------------------
def test_5_cross_user_isolation():
    # User B lists notes -> should not see User A's note
    r_list_b = requests.get(f"{API}/study-notes/", headers=headers_b)
    assert r_list_b.status_code == 200
    ids_b = [n["id"] for n in r_list_b.json()]
    assert note_a_id not in ids_b

    # User B attempts get User A's note -> 403 Forbidden
    r_get_b = requests.get(f"{API}/study-notes/{note_a_id}", headers=headers_b)
    assert r_get_b.status_code in (403, 404), f"Expected 403/404, got {r_get_b.status_code}"

    # User B attempts patch User A's note -> 403 Forbidden
    r_patch_b = requests.patch(f"{API}/study-notes/{note_a_id}", headers=headers_b, json={"title": "Hacked Title"})
    assert r_patch_b.status_code in (403, 404), f"Expected 403/404, got {r_patch_b.status_code}"

    # User B attempts delete User A's note -> 403 Forbidden
    r_del_b = requests.delete(f"{API}/study-notes/{note_a_id}", headers=headers_b)
    assert r_del_b.status_code in (403, 404), f"Expected 403/404, got {r_del_b.status_code}"

run_test("Test 5-8: Strict User Isolation (Cross-User Read/Update/Delete Blocked)", test_5_cross_user_isolation)

# ---------------------------------------------------------------------------
# Test 9 & 10: Input Validation Guards (Empty / Excessive Content)
# ---------------------------------------------------------------------------
def test_9_input_validation():
    # Empty / whitespace content
    r_empty = requests.post(f"{API}/study-notes/", headers=headers_a, json={"title": "Blank Note", "content": "   "})
    assert r_empty.status_code == 422, f"Expected 422 for empty content, got {r_empty.status_code}"

    # Excessive content (>50k chars)
    r_huge = requests.post(f"{API}/study-notes/", headers=headers_a, json={"title": "Huge Note", "content": "A" * 55000})
    assert r_huge.status_code == 422, f"Expected 422 for excessive content, got {r_huge.status_code}"

run_test("Test 9 & 10: Input Validation Guards (Empty Content & Length Limits)", test_9_input_validation)

# ---------------------------------------------------------------------------
# Test 11 & 12: Note Update & Note Deletion
# ---------------------------------------------------------------------------
def test_11_update_delete():
    # Update title and content
    r_patch = requests.patch(f"{API}/study-notes/{note_a_id}", headers=headers_a, json={"title": "Updated Note Title", "content": "Updated 2NF rules content."})
    assert r_patch.status_code == 200
    assert r_patch.json()["title"] == "Updated Note Title"
    assert r_patch.json()["content"] == "Updated 2NF rules content."

    # Create temporary note for deletion
    r_temp = requests.post(f"{API}/study-notes/", headers=headers_a, json={"content": "Temp note to delete"})
    temp_id = r_temp.json()["id"]

    # Delete
    r_del = requests.delete(f"{API}/study-notes/{temp_id}", headers=headers_a)
    assert r_del.status_code == 200

    # Retrieve deleted note -> 404
    r_verify = requests.get(f"{API}/study-notes/{temp_id}", headers=headers_a)
    assert r_verify.status_code == 404, f"Expected 404 for deleted note, got {r_verify.status_code}"

run_test("Test 11 & 12: Note Update, Note Deletion & 404 Verification", test_11_update_delete)

# ---------------------------------------------------------------------------
# Test 13 & 14: Resource & Conversation Linked Notes
# ---------------------------------------------------------------------------
def test_13_linked_notes():
    # Resource linked note
    r_res = requests.post(f"{API}/study-notes/", headers=headers_a, json={"title": "Resource Note", "content": "Scoped note content", "resource_id": resource_id})
    assert r_res.status_code == 201
    assert r_res.json()["resource_id"] == resource_id

    # Conversation linked note
    r_conv = requests.post(f"{API}/study-notes/", headers=headers_a, json={"title": "Conversation Note", "content": "Saved AI answer", "conversation_id": conv_id})
    assert r_conv.status_code == 201
    assert r_conv.json()["conversation_id"] == conv_id

run_test("Test 13 & 14: Resource-Linked and Conversation-Linked Note Creation", test_13_linked_notes)

# ---------------------------------------------------------------------------
# Test 15 & 16: Invalid Resource / Conversation IDs
# ---------------------------------------------------------------------------
def test_15_invalid_ids():
    # Invalid resource ID
    r_res = requests.post(f"{API}/study-notes/", headers=headers_a, json={"content": "Test", "resource_id": 999999})
    assert r_res.status_code == 404, f"Expected 404 for invalid resource ID, got {r_res.status_code}"

    # Invalid conversation ID
    r_conv = requests.post(f"{API}/study-notes/", headers=headers_a, json={"content": "Test", "conversation_id": 999999})
    assert r_conv.status_code == 404, f"Expected 404 for invalid conversation ID, got {r_conv.status_code}"

    # User B conversation ID linked by User A
    r_b_attack = requests.post(f"{API}/study-notes/", headers=headers_b, json={"content": "Test", "conversation_id": conv_id})
    assert r_b_attack.status_code == 403, f"Expected 403 when User B links User A's conversation, got {r_b_attack.status_code}"

run_test("Test 15 & 16: Invalid Resource & Conversation ID Validation", test_15_invalid_ids)

# ---------------------------------------------------------------------------
# Test 18-20: System Regression Checks
# ---------------------------------------------------------------------------
def test_18_regression():
    # /api/v1/conversations/
    r_c = requests.get(f"{API}/conversations/", headers=headers_a)
    assert r_c.status_code == 200

    # /api/v1/search/
    r_s = requests.post(f"{API}/search/", headers=headers_a, json={"query": "Normalization"})
    assert r_s.status_code == 200

    # /api/v1/resources/
    r_r = requests.get(f"{API}/resources/", headers=headers_a)
    assert r_r.status_code == 200

run_test("Test 18-20: System Regression Checks (Conversations, Search & Resources Intact)", test_18_regression)

# ---------------------------------------------------------------------------
# Summary
# ---------------------------------------------------------------------------
print("\n==================================================")
print(f"STUDY NOTES TEST RESULTS: {len(results['passed'])} PASSED, {len(results['failed'])} FAILED")
print("==================================================")

if __name__ == "__main__":
    if results["failed"]:
        for f in results["failed"]:
            print(f"  - {f[0]}: {f[1]}")
        sys.exit(1)
    else:
        print("All study note test scenarios passed with zero errors!\n")
        sys.exit(0)

