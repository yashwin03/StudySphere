"""
StudySphere — End-to-End Resource Upload Test
Tests: register → login → multipart POST /resources/ → list → detail fetch
"""
import json
import sys
import os
from fastapi.testclient import TestClient

# Add parent directory to path so app imports work cleanly
sys.path.insert(0, os.path.abspath(os.path.dirname(__file__)))

from app.main import app

client = TestClient(app)

class TestClientSession:
    def __init__(self, c):
        self.c = c
    def get(self, url, headers=None, **kwargs):
        path = url.replace("http://localhost:8000/api/v1", "/api/v1")
        return self.c.get(path, headers=headers, **kwargs)
    def post(self, url, headers=None, json=None, data=None, files=None, **kwargs):
        path = url.replace("http://localhost:8000/api/v1", "/api/v1")
        return self.c.post(path, headers=headers, json=json, data=data, files=files, **kwargs)
    def patch(self, url, headers=None, json=None, **kwargs):
        path = url.replace("http://localhost:8000/api/v1", "/api/v1")
        return self.c.patch(path, headers=headers, json=json, **kwargs)
    def put(self, url, headers=None, json=None, **kwargs):
        path = url.replace("http://localhost:8000/api/v1", "/api/v1")
        return self.c.put(path, headers=headers, json=json, **kwargs)
    def delete(self, url, headers=None, **kwargs):
        path = url.replace("http://localhost:8000/api/v1", "/api/v1")
        return self.c.delete(path, headers=headers, **kwargs)

requests = TestClientSession(client)

BASE = "http://localhost:8000/api/v1"
EMAIL = "e2e_upload_test@studysphere.dev"
PASSWORD = "TestPass123!"

def main():
    # ── 1. Register (idempotent — ignore 400 if user already exists) ──────────
    r = requests.post(f"{BASE}/auth/register", json={
        "name": "E2E Upload Tester",
        "email": EMAIL,
        "password": PASSWORD,
    })
    print(f"[1] Register -> {r.status_code}")
    if r.status_code not in (200, 201, 400):
        print("    Unexpected register error:", r.text)
        sys.exit(1)

    # ── 2. Login → obtain JWT ─────────────────────────────────────────────────
    r = requests.post(f"{BASE}/auth/login", json={"email": EMAIL, "password": PASSWORD})
    print(f"[2] Login    -> {r.status_code}")
    if r.status_code != 200:
        print("    Login failed:", r.text)
        sys.exit(1)
    token = r.json()["data"]["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # ── 3. Upload PDF via multipart/form-data ─────────────────────────────────
    with open("test_upload.pdf", "rb") as f:
        r = requests.post(
            f"{BASE}/resources/",
            headers=headers,
            data={
                "title": "DB Systems Notes (E2E Upload Test)",
                "description": "Automated end-to-end upload verification.",
                "subject": "Computer Science",
                "semester": "5",
                "university": "StudySphere University",
                "college": "School of Engineering",
                "branch": "CSE",
            },
            files={"file": ("test_upload.pdf", f, "application/pdf")},
        )
    print(f"[3] Upload   -> {r.status_code}")
    if r.status_code != 201:
        print("    Upload error body:", r.text)
        sys.exit(1)
    resource = r.json()
    print("    Created resource:")
    print("   ", json.dumps(resource, indent=4))
    rid = resource["id"]

    # ── 4. List resources — new resource must appear ──────────────────────────
    r = requests.get(f"{BASE}/resources/", headers=headers)
    print(f"[4] List     -> {r.status_code} | total items: {len(r.json())}")
    ids_in_list = [item["id"] for item in r.json()]
    assert rid in ids_in_list, f"Resource {rid} NOT found in listing!"
    print(f"    [OK] Resource ID {rid} present in listing")

    # ── 5. Fetch by ID — persistence check ───────────────────────────────────
    r = requests.get(f"{BASE}/resources/{rid}", headers=headers)
    print(f"[5] Detail   -> {r.status_code}")
    if r.status_code != 200:
        print("    Detail fetch failed:", r.text)
        sys.exit(1)
    detail = r.json()
    assert detail["title"] == "DB Systems Notes (E2E Upload Test)", "Title mismatch!"
    assert detail["file_type"] == "application/pdf", "File type mismatch!"
    assert detail["uploader_id"] is not None, "uploader_id missing!"
    print(f"    [OK] Persisted title: {detail['title']}")
    print(f"    [OK] File type:       {detail['file_type']}")
    print(f"    [OK] Uploader ID:     {detail['uploader_id']}")

    print()
    print("=" * 60)
    print("ALL CHECKS PASSED — upload, persistence, and listing verified")
    print("=" * 60)

if __name__ == "__main__":
    main()
