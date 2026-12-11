"""
Helpers shared by the single-turn chat endpoint and the conversation endpoints,
so validation, retrieval and source handling behave identically everywhere.
"""

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.ai.search.search_service import search_documents
from app.db.models import Resource

MAX_QUESTION_LEN = 2000


def clean_question(raw: str) -> str:
    """Strip and validate a student question; raise 422 when unusable."""
    question = (raw or "").strip()
    if not question:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Question must not be empty or whitespace only.",
        )
    if len(question) > MAX_QUESTION_LEN:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Question must be at most {MAX_QUESTION_LEN} characters.",
        )
    return question


def require_resource(db: Session, resource_id: int | None, *, scoped_conversation: bool = False) -> None:
    """Raise 404 when a referenced resource does not exist."""
    if resource_id is None:
        return
    exists = db.query(Resource.id).filter(Resource.id == resource_id).first()
    if exists is None:
        detail = (
            f"Resource {resource_id} associated with this conversation no longer exists."
            if scoped_conversation
            else f"Resource {resource_id} not found."
        )
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=detail)


def retrieve(db: Session, question: str, resource_id: int | None, top_k: int = 5) -> list[dict]:
    return search_documents(
        query=question,
        top_k=top_k,
        resource_id=resource_id,
        db=db,
    )


def no_context_message(resource_id: int | None) -> str:
    if resource_id is None:
        return (
            "I couldn't find anything in the library that relates to this question. "
            "Try rephrasing it, or upload study material that covers the topic."
        )
    return (
        "I couldn't find anything in this resource that relates to your question. "
        "Try rephrasing it, or ask in a general (library-wide) conversation."
    )


def best_score_per_resource(results: list[dict]) -> list[dict]:
    """One source entry per resource, keeping its best score, best first."""
    best: dict[int, float] = {}
    for item in results:
        rid = item["resource_id"]
        if rid not in best or item["score"] > best[rid]:
            best[rid] = item["score"]
    return [
        {"resource_id": rid, "score": round(score, 4)}
        for rid, score in sorted(best.items(), key=lambda kv: kv[1], reverse=True)
    ]


def attach_titles(db: Session, sources: list[dict]) -> list[dict]:
    """Add each source resource's title so the UI can show readable citations."""
    ids = [s["resource_id"] for s in sources]
    if not ids:
        return sources
    titles = dict(db.query(Resource.id, Resource.title).filter(Resource.id.in_(ids)).all())
    return [{**s, "title": titles.get(s["resource_id"])} for s in sources]
