"""
Regression tests for bugs fixed during the December 2026 code review.

Run through run_tests.py, which supplies an isolated SQLite database, vector
store and working directory. Each check names the bug it guards against.
"""
import os
import sys
from pathlib import Path
from unittest.mock import MagicMock, patch

sys.path.insert(0, os.path.abspath(os.path.dirname(__file__)))

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402
from app.core.config import settings  # noqa: E402
from app.db.database import SessionLocal  # noqa: E402
from app.db.models import Resource  # noqa: E402

client = TestClient(app)
API = "/api/v1"
passed = 0


def check(name, condition, detail=""):
    global passed
    assert condition, f"{name} FAILED {detail}"
    passed += 1
    print(f"  [PASS] {name}")


def make_pdf(text: str) -> bytes:
    import fitz

    doc = fitz.open()
    doc.new_page().insert_text((72, 72), text)
    data = doc.tobytes()
    doc.close()
    return data


def account(email, password="correct-horse-1"):
    client.post(f"{API}/auth/register", json={"name": "Tester", "email": email, "password": password})
    r = client.post(f"{API}/auth/login", json={"email": email, "password": password})
    return {"Authorization": f"Bearer {r.json()['data']['access_token']}"}


def upload(headers, text, title="Doc", name="doc.pdf", content=None, ctype="application/pdf"):
    body = content if content is not None else make_pdf(text)
    return client.post(
        f"{API}/resources/", headers=headers, data={"title": title},
        files={"file": (name, body, ctype)},
    )


def stub_model(generate):
    model = MagicMock()
    model.generate_content.side_effect = generate
    return patch("google.generativeai.GenerativeModel", return_value=model), patch("google.generativeai.configure")


print("=" * 70)
print("STUDYSPHERE REGRESSION SUITE")
print("=" * 70)

# --- Sign-up validation -----------------------------------------------------
r = client.post(f"{API}/auth/register", json={"name": "", "email": "blank@example.com", "password": ""})
check("Empty name and password are rejected (was 201)", r.status_code == 422, r.text)

r = client.post(f"{API}/auth/register", json={"name": "A", "email": "short@example.com", "password": "abc"})
check("Password under 8 characters is rejected", r.status_code == 422, r.text)

r = client.post(f"{API}/auth/register", json={"name": "A", "email": "long@example.com", "password": "x" * 100})
check("Password over 72 bytes gives 422, not a bcrypt 500", r.status_code == 422, r.text)

h = account("Student@Example.com")
r = client.post(f"{API}/auth/register", json={"name": "B", "email": "student@example.com", "password": "another-pass-2"})
check("Same email in different case can't create a second account", r.status_code == 400, r.text)

r = client.post(f"{API}/auth/login", json={"email": "STUDENT@example.COM", "password": "correct-horse-1"})
check("Login is case-insensitive on email", r.status_code == 200, r.text)

# --- Upload restrictions ----------------------------------------------------
r = upload(h, "", name="page.html", content=b"<script>alert(1)</script>", ctype="text/html")
check("HTML upload is refused (stored-XSS vector)", r.status_code == 415, r.text)

r = upload(h, "", name="fake.pdf", content=b"<html><script>alert(1)</script>", ctype="application/pdf")
check("Non-PDF content renamed to .pdf is refused", r.status_code == 415, r.text)

# Legacy non-PDF rows from before the fix must never be served inline.
Path("uploads").mkdir(exist_ok=True)
legacy = Path("uploads") / "legacy-upload"
legacy.write_bytes(b"<script>alert(1)</script>")
db = SessionLocal()
row = Resource(title="legacy", file_name="x.html", file_path=str(legacy), file_type="text/html", uploader_id=1)
db.add(row)
db.commit()
legacy_id = row.id
db.close()
r = client.get(f"{API}/resources/{legacy_id}/download", params={"inline": True}, headers=h)
check(
    "Legacy non-PDF file is served as an opaque attachment",
    r.headers["content-type"] == "application/octet-stream"
    and r.headers["content-disposition"].startswith("attachment")
    and r.headers.get("x-content-type-options") == "nosniff",
    str(dict(r.headers)),
)

# --- Chunking fits the embedding model --------------------------------------
from app.ai.embeddings.embedder import embedder  # noqa: E402
from app.ai.processing.text_processor import chunk_text  # noqa: E402

sample = Path("test_upload.pdf")
from app.ai.extraction.pdf_extractor import extract_text_from_pdf  # noqa: E402

chunks = chunk_text(extract_text_from_pdf(str(sample)) * 3)
limit = embedder.model.max_seq_length
longest = max(len(embedder.model.tokenizer(c)["input_ids"]) for c in chunks)
check(f"Every chunk fits the {limit}-token model window (longest {longest})", longest <= limit)

# --- Deleting a resource -----------------------------------------------------
keep = upload(h, "Photosynthesis converts light energy into chemical energy in chloroplasts.", title="Biology").json()["id"]
drop_resp = upload(h, "Deadlock requires mutual exclusion, hold and wait, no preemption and circular wait.", title="OS")
drop = drop_resp.json()["id"]

before = set(os.listdir("uploads"))
with patch("app.ai.embeddings.embedder.embedder.encode", side_effect=AssertionError("re-embedded")) as enc:
    r = client.delete(f"{API}/resources/{drop}", headers=h)
check("Deleting a resource succeeds without re-embedding the library", r.status_code == 200 and not enc.called, r.text)
check("Deleting a resource removes its file from disk", len(set(os.listdir("uploads"))) == len(before) - 1)

r = client.post(f"{API}/search/", headers=h, json={"query": "how do plants turn light into chemical energy"})
hits = r.json()["results"]
check(
    "Other resources stay searchable after a delete, with titles",
    hits and hits[0]["resource_id"] == keep and hits[0]["title"] == "Biology",
    str(hits),
)

r = client.post(f"{API}/search/", headers=h, json={"query": "recipe for chocolate chip cookies"})
check("Unrelated query returns no results instead of random chunks", r.json()["results"] == [], r.text)

r = client.get(f"{API}/resources/{keep}", headers=h)
check("Resources include the uploader's name", r.json().get("uploader_name") == "Tester", r.text)

# --- AI failures are errors, never fake answers -----------------------------
conv = client.post(f"{API}/conversations/", headers=h, json={"resource_id": keep}).json()["id"]
question = "How does photosynthesis store light energy?"

def fail(*_a, **_k):
    raise RuntimeError("quota exceeded")

with patch.object(settings, "LLM_API_KEY", "test-key"):
    p1, p2 = stub_model(fail)
    with p1, p2:
        r = client.post(f"{API}/conversations/{conv}/messages/", headers=h, json={"question": question})
check("Provider failure returns 503 (was 200 + 'Mock AI answer')", r.status_code == 503, r.text)
msgs = client.get(f"{API}/conversations/{conv}", headers=h).json()["messages"]
check("Nothing is saved when generation fails", msgs == [], str(msgs))

with patch.object(settings, "LLM_API_KEY", "test-key"):
    p1, p2 = stub_model(fail)
    with p1, p2:
        body = client.post(f"{API}/conversations/{conv}/messages/stream", headers=h, json={"question": question}).text
check("Streaming failure emits an error event, not 'complete'", "event: error" in body and "event: complete" not in body, body)
msgs = client.get(f"{API}/conversations/{conv}", headers=h).json()["messages"]
check("Failed stream leaves no half-saved exchange", msgs == [], str(msgs))

captured = {}

def record(prompt, stream=False):
    captured["prompt"] = prompt
    part = MagicMock()
    part.text = "Light energy is stored as chemical energy."
    return [part] if stream else part

with patch.object(settings, "LLM_API_KEY", "test-key"):
    p1, p2 = stub_model(record)
    with p1, p2:
        body = client.post(f"{API}/conversations/{conv}/messages/stream", headers=h, json={"question": question}).text
check("Current question appears once in the prompt (was twice)", captured["prompt"].count(question) == 1)
check("Stream sends sources first and completes", body.index("event: sources") < body.index("event: token") < body.index("event: complete"))
msgs = client.get(f"{API}/conversations/{conv}", headers=h).json()["messages"]
check(
    "Successful stream saves question then answer, in order",
    [m["role"] for m in msgs] == ["user", "assistant"] and msgs[1]["content"].startswith("Light energy"),
    str(msgs),
)

# Follow-up: previous exchange is history, new question is not duplicated.
follow = "And where does that happen in the cell?"
with patch.object(settings, "LLM_API_KEY", "test-key"):
    p1, p2 = stub_model(record)
    with p1, p2:
        client.post(f"{API}/conversations/{conv}/messages/", headers=h, json={"question": follow})
check(
    "Follow-up prompt includes earlier turn once and the new question once",
    captured["prompt"].count(question) == 1 and captured["prompt"].count(follow) == 1,
)

print("=" * 70)
print(f"REGRESSION RESULTS: {passed} PASSED, 0 FAILED")
print("=" * 70)
