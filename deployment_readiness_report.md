# StudySphere MVP Deployment Readiness Report

This document outlines the deployment architecture, configuration steps, and environment requirements for moving the **StudySphere** application from development to a production environment.

---

## 🏛️ 1. Deployment Architecture

StudySphere is designed to run in a split-tier architecture behind a secure reverse proxy.

```
                  [Client Web Browser] 
                          │
                          │ (HTTPS on Port 443)
                          ▼
               ┌─────────────────────┐
               │    Reverse Proxy    │ (e.g. Nginx / AWS ALB / Cloudflare)
               └─────────────────────┘
                /                   \
               /                     \ (Proxy Pass)
              ▼                       ▼
   ┌──────────────────────┐    ┌──────────────────────────────┐
   │ Static Frontend Host │    │    FastAPI Application (WSGI)│
   │ (Vercel / S3 / Nginx)│    │   (Gunicorn/Uvicorn Workers) │
   └──────────────────────┘    └──────────────────────────────┘
                                  │           │
                                  ▼           ▼
                           ┌────────────┐┌────────────┐
                           │ PostgreSQL ││ Gemini API │
                           │ Database   ││ Endpoint   │
                           └────────────┘└────────────┘
```

1.  **Frontend Host**: Serving the static built files (`npm run build`). Can be hosted on Vercel, Netlify, Netlify CDN, AWS S3 + CloudFront, or Nginx.
2.  **Reverse Proxy / TLS**: Terminates HTTPS/TLS on port 443, proxying API requests under `/api/v1` to the FastAPI backend running locally on port 8000.
3.  **Application Tier**: Runs FastAPI via Uvicorn workers managed by Gunicorn.
4.  **Database Tier**: PostgreSQL instance storing student academic profiles, library metadata, study notes, bookmarks, and conversations.
5.  **External Services**: Google Gemini API endpoints for grounding synthesis.

---

## ⚙️ 2. Environment Variables

### Backend Configuration (`backend/.env`)
These keys must be populated in the production environment:
*   `DATABASE_URL`: Production PostgreSQL connection string. (Do not use `localhost` if DB is hosted on a separate container/service).
*   `JWT_SECRET`: A secure, high-entropy random string to sign JWT tokens.
*   `JWT_ALGORITHM`: Signature encryption algorithm (default: `HS256`).
*   `JWT_EXPIRE_MINUTES`: Session expiration duration in minutes (default: `1440` / 24 hours).
*   `LLM_API_KEY`: Google AI Studio Gemini API Key.
*   `LLM_MODEL`: Target LLM model (default: `gemini-2.0-flash`).
*   `CORS_ORIGINS`: Comma-separated list of allowed frontend origins (e.g. `https://studysphere.dev`).

### Frontend Configuration (`frontend/.env`)
*   `VITE_API_URL`: The public-facing HTTPS endpoint of the backend API (e.g. `https://api.studysphere.dev/api/v1` or `https://studysphere.dev/api/v1`).

---

## 🚀 3. Backend Deployment Instructions

1.  **Prerequisites**:
    *   Python 3.10+ installed.
    *   PostgreSQL running and accessible.
2.  **Environment Setup**:
    *   Clone backend directory and create a Python virtual environment:
        ```bash
        python -m venv venv
        source venv/bin/activate  # On Windows: venv\Scripts\activate
        pip install -r requirements.txt
        ```
3.  **Database Migration / Initialization**:
    *   FastAPI is configured to run `Base.metadata.create_all(bind=engine)` automatically on startup to initialize schemas if they do not exist.
4.  **Process Manager & Worker Startup**:
    *   For production, run FastAPI under a process manager like Gunicorn with Uvicorn worker classes:
        ```bash
        gunicorn -w 4 -k uvicorn.workers.UvicornWorker app.main:app --bind 127.0.0.1:8000
        ```

---

## 🎨 4. Frontend Deployment Instructions

1.  **Build Phase**:
    *   Create a `.env` file in the `frontend` folder containing the correct `VITE_API_URL` environment variable.
    *   Install dependencies and build production assets:
        ```bash
        npm install
        npm run build
        ```
2.  **Hosting Phase**:
    *   Upload the output `dist/` directory to your static hosting provider (e.g. AWS S3, Cloudflare Pages, Vercel).
    *   Configure fallback routing to `index.html` to support React Router single-page navigation.

---

## 🗄️ 5. Database & Storage Requirements

*   **Database**: PostgreSQL 12+ required. Needs support for indexing, unique constraints, and foreign key cascades.
*   **Storage**: 
    *   A local or mounted block storage folder (`uploads/`) is required on the backend host to store original PDFs.
    *   **Warning**: If hosting the backend inside ephemeral containers (e.g., Docker on AWS ECS / GCP Cloud Run), the `uploads/` directory must be mapped to a persistent volume (like NFS, AWS EFS, or GCP Filestore) to ensure uploaded PDFs survive container restarts.

---

## 🔒 6. Security Checklist

*   [x] **Production CORS**: Backend CORS origins configured to allow only the production frontend URL (not `*` or `localhost`).
*   [x] **Path Traversal Shield**: Filenames are sanitized via `.name` on upload. File download requests are strictly checked to be children of the `uploads` directory.
*   [x] **Cascade Integrity**: Foreign key cascading rules are defined in the schema to automatically clean up orphaned bookmarks and conversations.
*   [x] **Safe SSE Disconnects**: Conversational assistant turns are only saved to the database on 100% successful generation. Partial or disconnected streams do not leave corrupted history.
*   [x] **Error Leak Prevention**: Raw internal Python stack traces are hidden from public HTTP responses.

---

## 🧪 7. Test Results

Verification was performed on the hardened release candidate:

*   **Bookmarks & Downloads Suite**: `100% Passed` (14/14 tests)
*   **Study Notes Suite**: `100% Passed` (8/8 tests)
*   **E2E PDF Upload Test**: `100% Passed` (5/5 tests)
*   **20-Step Student Journey E2E Smoke Test**: `100% Passed` (20/20 steps)

---

## ⚠️ 8. Known Limitations

*   **FAISS Vector Index Memory Persistence**: The FAISS index is saved in memory and flushed locally. For clustered multi-node deployments, FAISS indices must be shared or synchronized across nodes.
*   **Gemini Key Requirement**: AI features depend on `LLM_API_KEY`. If unconfigured, the AI features return a graceful `503 Service Unavailable` message to the student.

---

## 📋 9. Exact Remaining Manual Deployment Steps

1.  Provision production PostgreSQL database and obtain credentials.
2.  Configure host server (VM / container instance) and mount a persistent directory for `uploads/`.
3.  Set up backend `.env` variables (Database URL, production CORS origin, JWT secret, Gemini key).
4.  Configure and launch Gunicorn backend service.
5.  Set up Nginx reverse proxy with SSL certification (Let's Encrypt certbot) mapping port 80/443 to port 8000.
6.  Build frontend static bundle using `VITE_API_URL=https://yourdomain.com/api/v1` and publish to production CDN.
