from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.api.routes.search import router as search_router
from app.api.routes.auth import router as auth_router
from app.db.database import Base, engine
from app.db import models
from app.api.resources import router as resource_router
from app.api.routes.users import router as users_router
from app.db import academic_models
from app.api.routes.academic import router as academic_router
from app.api.routes.chat import router as chat_router
from app.api.routes.conversations import router as conversations_router
from app.api.routes.study_notes import router as study_notes_router
from app.api.routes.bookmarks import router as bookmarks_router
from app.api.routes.collections import router as collections_router
Base.metadata.create_all(bind=engine)


app = FastAPI(
    title="StudySphere API",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


app.include_router(
    resource_router,
    prefix="/api/v1",
)

app.include_router(
    auth_router,
    prefix="/api/v1",
)
@app.get("/")
def root():
    return {
        "success": True,
        "message": "StudySphere API is running",
    }


@app.get("/health")
def health():
    return {
        "success": True,
        "message": "API is healthy",
    }
app.include_router(
    users_router,
    prefix="/api/v1",
)
app.include_router(
    academic_router,
    prefix="/api/v1",
)
app.include_router(
    search_router,
    prefix="/api/v1",
)
app.include_router(
    chat_router,
    prefix="/api/v1/chat",
)
app.include_router(
    conversations_router,
    prefix="/api/v1",
)
app.include_router(
    study_notes_router,
    prefix="/api/v1",
)
app.include_router(
    bookmarks_router,
    prefix="/api/v1",
)
app.include_router(
    collections_router,
    prefix="/api/v1",
)

