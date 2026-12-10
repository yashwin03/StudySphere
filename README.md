# StudySphere

A study platform where students share course material and learn from it with AI. Upload PDFs, find passages by meaning, and ask an assistant questions that are answered only from the uploaded documents, with sources.

## Features

- **Resource library.** Upload PDFs with subject, semester, university, college and branch. Filter, bookmark, preview in the browser, download. Scanned PDFs are read with OCR.
- **Semantic search.** Finds passages by meaning rather than exact words, across every document.
- **AI Study Assistant.** Multi-turn chat across the whole library or scoped to one document. Answers stream in, cite their sources, and can be saved as notes. Answers come only from retrieved document text.
- **Study prompt generator.** Turns a document into a ready-to-paste tutoring prompt for ChatGPT, Claude or Gemini.
- **Study notes.** Create, tag, pin and search notes, optionally linked to a resource or conversation.
- **Collections.** Group resources, e.g. for an exam.

## Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite, Tailwind CSS 4, pdf.js |
| Backend | FastAPI, SQLAlchemy 2, PostgreSQL |
| AI | sentence-transformers `all-MiniLM-L6-v2` embeddings, FAISS, EasyOCR, Google Gemini |

```
React (5173) ──/api──▶ FastAPI (8000) ──▶ PostgreSQL
                            │
                            ├─▶ uploads/          original PDFs
                            ├─▶ vector_store/     FAISS index + chunk metadata
                            └─▶ Gemini API        answers and study prompts
```

## Setup

Requirements: Python 3.12 or 3.13, Node.js 20+, PostgreSQL 14+.

### 1. Database

```bash
createdb studysphere
```

Tables are created automatically on first start.

### 2. Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
```

Edit `backend/.env`:

- `DATABASE_URL`, e.g. `postgresql+psycopg2://user:password@127.0.0.1:5432/studysphere`
- `JWT_SECRET`: **required**; the server will not start with the example value. Generate one with `python -c "import secrets; print(secrets.token_urlsafe(48))"`
- `LLM_API_KEY`: a Gemini key from https://aistudio.google.com/app/apikey. Without it, everything except the AI assistant and study prompts still works.

Run it:

```bash
uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Run a **single worker process**: the search index is held in memory by the process. API docs are at http://127.0.0.1:8000/docs.

The first start downloads the embedding model (~90 MB); the first scanned PDF downloads the OCR model.

### 3. Frontend

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. The dev server forwards `/api` to the backend.

## Tests

```bash
cd backend
python run_tests.py
```

Each run uses a throwaway SQLite database, upload folder and vector store, so it never touches your real data. The AI provider is stubbed; no API key is needed.

Frontend: `npm run lint` and `npm run build`.

## Maintenance

**Rebuild the search index** after changing chunking or the embedding model, or if the server reports the vector store is inconsistent. Stop the server first:

```bash
cd backend
python reindex.py          # add --force if the existing index is corrupt
```

This re-embeds the text already stored in the database; PDFs are not re-read.

## Project layout

```
backend/
  app/
    api/            routes: resources, auth, users, search, chat, conversations,
                    study notes, bookmarks, collections, academic
    ai/             extraction (PDF/OCR), chunking, embeddings, FAISS store,
                    search, LLM generation, study-prompt generator
    db/             SQLAlchemy models
    services/       shared business logic
  run_tests.py      runs every test_*.py suite in isolation
  reindex.py        rebuilds the vector store
frontend/
  src/pages/        Dashboard, Resources, ResourceDetail, Assistant,
                    Collections, Bookmarks, StudyNotes, Profile, Login, Register
  src/services/api.js   API client
Docs/PRD.md         product requirements
```

## Known limitations

- Only PDFs are accepted. DOCX, PPT and images are not processed yet.
- Schema changes need a manual migration; `create_all` only creates missing tables.
- Login has no rate limiting; put the API behind a proxy that limits it before exposing it publicly.
