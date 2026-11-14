"""
Chat endpoint  —  POST /api/v1/chat/

Implements the full RAG pipeline:
  user question
    → JWT authentication
    → optional resource_id validation
    → FAISS retrieval (existing infrastructure, no second vector DB)
    → context assembly
    → prompt construction
    → LLM generation (Gemini, via llm_service abstraction)
    → answer + source references
"""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.ai.generation.llm_service import generate_answer
from app.ai.search.search_service import search_documents
from app.core.auth_dependency import get_current_user
from app.db.database import get_db
from app.db.models import Resource, User
from app.schemas.chat import ChatRequest, ChatResponse, ChatSource

router = APIRouter()

# Maximum characters in a question (simple guard, not a hard limit)
_MAX_QUESTION_LEN = 2000


@router.post(
    "/",
    response_model=ChatResponse,
    summary="Ask the AI study assistant a question",
)
def chat(
    payload: ChatRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # ------------------------------------------------------------------
    # 1. Validate question
    # ------------------------------------------------------------------
    question = payload.question.strip()

    if not question:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Question must not be empty or whitespace only.",
        )

    if len(question) > _MAX_QUESTION_LEN:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Question must be at most {_MAX_QUESTION_LEN} characters.",
        )

    # ------------------------------------------------------------------
    # 2. Validate resource_id (when provided)
    # ------------------------------------------------------------------
    if payload.resource_id is not None:
        resource = (
            db.query(Resource)
            .filter(Resource.id == payload.resource_id)
            .first()
        )
        if resource is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Resource {payload.resource_id} not found.",
            )

    # ------------------------------------------------------------------
    # 3. Retrieve relevant chunks from FAISS
    # ------------------------------------------------------------------
    results = search_documents(
        query=question,
        top_k=payload.top_k,
        resource_id=payload.resource_id,
        db=db,
    )


    if not results:
        no_context_msg = (
            "No relevant study material was found for your question."
            if payload.resource_id is None
            else (
                f"No relevant content was found in resource {payload.resource_id} "
                "for your question. The document may not have been indexed yet."
            )
        )
        return ChatResponse(
            question=question,
            answer=no_context_msg,
            sources=[],
        )

    # ------------------------------------------------------------------
    # 4. Deduplicate sources (keep best score per resource_id)
    # ------------------------------------------------------------------
    seen: dict[int, float] = {}
    for item in results:
        rid = item["resource_id"]
        if rid not in seen or item["score"] > seen[rid]:
            seen[rid] = item["score"]

    sources = [
        ChatSource(resource_id=rid, score=round(score, 4))
        for rid, score in seen.items()
    ]

    # ------------------------------------------------------------------
    # 5. Generate answer via LLM
    # ------------------------------------------------------------------
    answer = generate_answer(
        question=question,
        retrieved_chunks=results,
    )

    return ChatResponse(
        question=question,
        answer=answer,
        sources=sources,
    )
