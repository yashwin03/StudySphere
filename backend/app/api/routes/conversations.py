"""
Conversations API  —  /api/v1/conversations/

Implements persistent multi-turn AI study conversations.

Endpoints:
    POST   /api/v1/conversations/                           Create conversation
    GET    /api/v1/conversations/                           List user conversations
    GET    /api/v1/conversations/{id}                       Get conversation + messages
    POST   /api/v1/conversations/{id}/messages/             Send message (full RAG)
    POST   /api/v1/conversations/{id}/messages/stream       Send message with real-time SSE token streaming
    DELETE /api/v1/conversations/{id}                       Delete conversation

Security:
    All endpoints require JWT authentication.
    Ownership verified on every access — users cannot read/write other users' conversations.
    Resource-scope is fixed at conversation creation and never changeable.
    FAISS retrieval always cross-checks active PostgreSQL resource IDs.
    Conversation history is treated as untrusted text in clearly delimited prompt sections.

Persistence rule:
    A question and its answer are saved together, and only once the answer is
    complete. A failed or abandoned generation leaves no half-finished exchange.
"""

from datetime import datetime
import json
import logging

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.ai.generation.llm_service import (
    LLMProviderError,
    PROVIDER_FAILURE_DETAIL,
    generate_answer_with_history,
    generate_answer_with_history_stream,
)
from app.core.auth_dependency import get_current_user
from app.core.config import settings
from app.db.database import SessionLocal, get_db
from app.db.models import ChatMessage, Conversation, User
from app.schemas.chat import ChatSource
from app.schemas.conversation import (
    ConversationCreate,
    ConversationDetail,
    ConversationResponse,
    MessageResponse,
    SendMessageRequest,
    SendMessageResponse,
)
from app.services.chat_support import (
    attach_titles,
    best_score_per_resource,
    clean_question,
    no_context_message,
    require_resource,
    retrieve,
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/conversations", tags=["Conversations"])

_TITLE_MAX_LEN = 160

_SSE_HEADERS = {
    "Cache-Control": "no-cache",
    "Connection": "keep-alive",
    "X-Accel-Buffering": "no",  # stop reverse proxies buffering the stream
}


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _get_owned(db: Session, conversation_id: int, user_id: int) -> Conversation:
    """Return the conversation, or raise 404 if missing / 403 if not the user's."""
    conversation = (
        db.query(Conversation)
        .filter(Conversation.id == conversation_id)
        .first()
    )
    if conversation is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Conversation not found.",
        )
    if conversation.user_id != user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied.",
        )
    return conversation


def _load_bounded_history(
    db: Session,
    conversation_id: int,
    limit_pairs: int,
) -> list[dict]:
    """
    Load the most recent `limit_pairs` user+assistant exchange pairs, oldest
    first. Must be called BEFORE the current question is saved, otherwise the
    question appears both in the history and as the current question.
    """
    rows = (
        db.query(ChatMessage)
        .filter(ChatMessage.conversation_id == conversation_id)
        .order_by(ChatMessage.created_at.desc(), ChatMessage.id.desc())
        .limit(limit_pairs * 2)
        .all()
    )
    return [{"role": m.role, "content": m.content} for m in reversed(rows)]


def _save_exchange(
    db: Session,
    conversation_id: int,
    question: str,
    answer: str,
) -> ChatMessage:
    """Persist one question + answer pair atomically and touch the conversation."""
    now = datetime.utcnow()
    db.add(ChatMessage(
        conversation_id=conversation_id,
        role="user",
        content=question,
        created_at=now,
    ))
    assistant_msg = ChatMessage(
        conversation_id=conversation_id,
        role="assistant",
        content=answer,
        created_at=now,
    )
    db.add(assistant_msg)

    conversation = (
        db.query(Conversation)
        .filter(Conversation.id == conversation_id)
        .first()
    )
    if conversation is not None:
        if conversation.title is None:
            conversation.title = question[:_TITLE_MAX_LEN]
        conversation.updated_at = now

    db.commit()
    db.refresh(assistant_msg)
    return assistant_msg


def _sse(event: str, payload: dict) -> str:
    return f"event: {event}\ndata: {json.dumps(payload)}\n\n"


# ---------------------------------------------------------------------------
# POST /api/v1/conversations/
# ---------------------------------------------------------------------------

@router.post(
    "/",
    response_model=ConversationResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new conversation",
)
def create_conversation(
    payload: ConversationCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_resource(db, payload.resource_id)

    now = datetime.utcnow()
    conversation = Conversation(
        user_id=current_user.id,
        resource_id=payload.resource_id,
        title=None,  # Set from first question
        created_at=now,
        updated_at=now,
    )
    db.add(conversation)
    db.commit()
    db.refresh(conversation)

    return conversation


# ---------------------------------------------------------------------------
# GET /api/v1/conversations/
# ---------------------------------------------------------------------------

@router.get(
    "/",
    response_model=list[ConversationResponse],
    summary="List authenticated user's conversations",
)
def list_conversations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(Conversation)
        .filter(Conversation.user_id == current_user.id)
        .order_by(Conversation.updated_at.desc())
        .all()
    )


# ---------------------------------------------------------------------------
# GET /api/v1/conversations/{conversation_id}
# ---------------------------------------------------------------------------

@router.get(
    "/{conversation_id}",
    response_model=ConversationDetail,
    summary="Get a conversation with all its messages",
)
def get_conversation(
    conversation_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conversation = _get_owned(db, conversation_id, current_user.id)

    messages = (
        db.query(ChatMessage)
        .filter(ChatMessage.conversation_id == conversation_id)
        .order_by(ChatMessage.created_at, ChatMessage.id)
        .all()
    )

    return ConversationDetail(
        id=conversation.id,
        user_id=conversation.user_id,
        resource_id=conversation.resource_id,
        title=conversation.title,
        created_at=conversation.created_at,
        updated_at=conversation.updated_at,
        messages=[
            MessageResponse(
                id=m.id,
                role=m.role,
                content=m.content,
                created_at=m.created_at,
            )
            for m in messages
        ],
    )


# ---------------------------------------------------------------------------
# POST /api/v1/conversations/{conversation_id}/messages/
# ---------------------------------------------------------------------------

@router.post(
    "/{conversation_id}/messages/",
    response_model=SendMessageResponse,
    summary="Send a message and get a grounded AI response (non-streaming)",
)
def send_message(
    conversation_id: int,
    payload: SendMessageRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conversation = _get_owned(db, conversation_id, current_user.id)
    question = clean_question(payload.question)
    resource_id = conversation.resource_id
    require_resource(db, resource_id, scoped_conversation=True)

    results = retrieve(db, question, resource_id)

    if not results:
        answer = no_context_message(resource_id)
        assistant_msg = _save_exchange(db, conversation_id, question, answer)
        return SendMessageResponse(message_id=assistant_msg.id, answer=answer, sources=[])

    sources = attach_titles(db, best_score_per_resource(results))
    history = _load_bounded_history(db, conversation_id, settings.CONVERSATION_HISTORY_LIMIT)

    # Raises 503 on provider failure; nothing is saved in that case.
    answer = generate_answer_with_history(
        question=question,
        retrieved_chunks=results,
        history=history,
    )

    assistant_msg = _save_exchange(db, conversation_id, question, answer)

    return SendMessageResponse(
        message_id=assistant_msg.id,
        answer=answer,
        sources=[ChatSource(**s) for s in sources],
    )


# ---------------------------------------------------------------------------
# POST /api/v1/conversations/{conversation_id}/messages/stream
# ---------------------------------------------------------------------------

@router.post(
    "/{conversation_id}/messages/stream",
    summary="Send a message and stream the grounded AI response via SSE",
)
def send_message_stream(
    conversation_id: int,
    payload: SendMessageRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Server-Sent Events:
        event: sources   {"sources": [...]}            sent first, when context was found
        event: token     {"text": "..."}               zero or more
        event: complete  {"message_id": n, "sources": [...]}
        event: error     {"message": "..."}            generation failed; nothing saved
    """
    conversation = _get_owned(db, conversation_id, current_user.id)
    question = clean_question(payload.question)
    resource_id = conversation.resource_id
    require_resource(db, resource_id, scoped_conversation=True)

    if not settings.LLM_API_KEY:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "AI assistant is not configured. "
                "Set the LLM_API_KEY environment variable to enable it."
            ),
        )

    results = retrieve(db, question, resource_id)

    if not results:
        answer = no_context_message(resource_id)
        assistant_msg = _save_exchange(db, conversation_id, question, answer)
        message_id = assistant_msg.id

        def no_context_events():
            yield _sse("token", {"text": answer})
            yield _sse("complete", {"message_id": message_id, "sources": []})

        return StreamingResponse(
            no_context_events(),
            media_type="text/event-stream",
            headers=_SSE_HEADERS,
        )

    sources = attach_titles(db, best_score_per_resource(results))
    history = _load_bounded_history(db, conversation_id, settings.CONVERSATION_HISTORY_LIMIT)

    def events():
        yield _sse("sources", {"sources": sources})

        parts: list[str] = []
        try:
            for fragment in generate_answer_with_history_stream(
                question=question,
                retrieved_chunks=results,
                history=history,
            ):
                parts.append(fragment)
                yield _sse("token", {"text": fragment})
        except LLMProviderError as exc:
            yield _sse("error", {"message": str(exc)})
            return
        except HTTPException as exc:  # configuration problems
            yield _sse("error", {"message": str(exc.detail)})
            return
        except Exception:
            logger.exception("Unexpected failure while streaming conversation %s", conversation_id)
            yield _sse("error", {"message": PROVIDER_FAILURE_DETAIL})
            return

        answer = "".join(parts).strip()
        if not answer:
            yield _sse("error", {"message": PROVIDER_FAILURE_DETAIL})
            return

        # The request-scoped session may already be closed while streaming.
        stream_db = SessionLocal()
        try:
            assistant_msg = _save_exchange(stream_db, conversation_id, question, answer)
            message_id = assistant_msg.id
        except Exception:
            stream_db.rollback()
            logger.exception("Failed to save streamed answer for conversation %s", conversation_id)
            yield _sse("error", {"message": "The answer was generated but could not be saved."})
            return
        finally:
            stream_db.close()

        yield _sse("complete", {"message_id": message_id, "sources": sources})

    return StreamingResponse(
        events(),
        media_type="text/event-stream",
        headers=_SSE_HEADERS,
    )


# ---------------------------------------------------------------------------
# DELETE /api/v1/conversations/{conversation_id}
# ---------------------------------------------------------------------------

@router.delete(
    "/{conversation_id}",
    summary="Delete a conversation and all its messages",
)
def delete_conversation(
    conversation_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conversation = _get_owned(db, conversation_id, current_user.id)

    db.delete(conversation)
    db.commit()

    return {
        "success": True,
        "message": "Conversation deleted successfully.",
    }
