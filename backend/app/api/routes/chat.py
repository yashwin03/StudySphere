"""
Chat endpoint  —  POST /api/v1/chat/

Single-turn RAG question answering (no stored history):
  question → JWT auth → optional resource validation → FAISS retrieval
  → LLM generation (Gemini, via llm_service) → answer + source references
"""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.ai.generation.llm_service import generate_answer
from app.core.auth_dependency import get_current_user
from app.db.database import get_db
from app.db.models import User
from app.schemas.chat import ChatRequest, ChatResponse, ChatSource
from app.services.chat_support import (
    attach_titles,
    best_score_per_resource,
    clean_question,
    no_context_message,
    require_resource,
    retrieve,
)

router = APIRouter()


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
    question = clean_question(payload.question)
    require_resource(db, payload.resource_id)

    results = retrieve(db, question, payload.resource_id, top_k=payload.top_k)

    if not results:
        return ChatResponse(
            question=question,
            answer=no_context_message(payload.resource_id),
            sources=[],
        )

    sources = attach_titles(db, best_score_per_resource(results))

    # Raises 503 on provider failure instead of returning placeholder text.
    answer = generate_answer(question=question, retrieved_chunks=results)

    return ChatResponse(
        question=question,
        answer=answer,
        sources=[ChatSource(**s) for s in sources],
    )
