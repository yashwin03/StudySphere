"""
Conversations API  —  /api/v1/conversations/

Implements persistent multi-turn AI study conversations.

Endpoints:
    POST   /api/v1/conversations/                           Create conversation
    GET    /api/v1/conversations/                           List user conversations
    GET    /api/v1/conversations/{id}                       Get conversation + messages
    POST   /api/v1/conversations/{id}/messages/             Send message (full RAG)
    POST   /api/v1/conversations/{id}/messages/stream        Send message with real-time SSE token streaming
    DELETE /api/v1/conversations/{id}                       Delete conversation

Security:
    All endpoints require JWT authentication.
    Ownership verified on every access — users cannot read/write other users' conversations.
    Resource-scope is fixed at conversation creation and never changeable.
    FAISS retrieval always cross-checks active PostgreSQL resource IDs.
    Conversation history is treated as untrusted text in clearly delimited prompt sections.
"""

from datetime import datetime, timezone
import json

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.ai.generation.llm_service import (
    generate_answer_with_history,
    generate_answer_with_history_stream,
)
from app.ai.search.search_service import search_documents
from app.core.auth_dependency import get_current_user
from app.core.config import settings
from app.db.database import SessionLocal, get_db
from app.db.models import ChatMessage, Conversation, Resource, User
from app.schemas.chat import ChatSource
from app.schemas.conversation import (
    ConversationCreate,
    ConversationDetail,
    ConversationResponse,
    MessageResponse,
    SendMessageRequest,
    SendMessageResponse,
)

router = APIRouter(prefix="/conversations", tags=["Conversations"])

_MAX_QUESTION_LEN = 2000
_TITLE_MAX_LEN = 160


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _assert_owned(conversation: Conversation | None, user_id: int) -> Conversation:
    """Raise 404 if not found; 403 if owned by a different user."""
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
    Load the most recent `limit_pairs` user+assistant exchange pairs.

    Returns messages in chronological order (oldest first) so the LLM
    sees the conversation in the correct temporal sequence.
    """
    limit_msgs = limit_pairs * 2
    rows = (
        db.query(ChatMessage)
        .filter(ChatMessage.conversation_id == conversation_id)
        .order_by(ChatMessage.created_at.desc())
        .limit(limit_msgs)
        .all()
    )
    # Reverse to chronological order
    rows = list(reversed(rows))
    return [{"role": m.role, "content": m.content} for m in rows]


def _touch_conversation(db: Session, conversation: Conversation) -> None:
    """Update conversation.updated_at to now."""
    conversation.updated_at = datetime.now(timezone.utc).replace(tzinfo=None)
    db.add(conversation)
    db.commit()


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
    # Validate resource exists if resource_id is provided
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

    conversation = Conversation(
        user_id=current_user.id,
        resource_id=payload.resource_id,
        title=None,  # Set from first question
        created_at=datetime.utcnow(),
        updated_at=datetime.utcnow(),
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
    conversations = (
        db.query(Conversation)
        .filter(Conversation.user_id == current_user.id)
        .order_by(Conversation.updated_at.desc())
        .all()
    )
    return conversations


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
    conversation = (
        db.query(Conversation)
        .filter(Conversation.id == conversation_id)
        .first()
    )
    _assert_owned(conversation, current_user.id)

    messages = (
        db.query(ChatMessage)
        .filter(ChatMessage.conversation_id == conversation_id)
        .order_by(ChatMessage.created_at)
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
    # 1. Load conversation + verify ownership
    conversation = (
        db.query(Conversation)
        .filter(Conversation.id == conversation_id)
        .first()
    )
    _assert_owned(conversation, current_user.id)

    # 2. Validate question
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

    # 3. Validate resource scope
    resource_id = conversation.resource_id
    if resource_id is not None:
        resource = (
            db.query(Resource)
            .filter(Resource.id == resource_id)
            .first()
        )
        if resource is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=(
                    f"Resource {resource_id} associated with this conversation "
                    "no longer exists."
                ),
            )

    # 4. FAISS retrieval
    results = search_documents(
        query=question,
        top_k=5,
        resource_id=resource_id,
        db=db,
    )

    if not results:
        no_context = (
            "No relevant study material was found for your question."
            if resource_id is None
            else (
                f"No relevant content was found in resource {resource_id} "
                "for your question. The document may not have been indexed yet."
            )
        )
        user_msg = ChatMessage(
            conversation_id=conversation_id,
            role="user",
            content=question,
            created_at=datetime.utcnow(),
        )
        db.add(user_msg)

        assistant_msg = ChatMessage(
            conversation_id=conversation_id,
            role="assistant",
            content=no_context,
            created_at=datetime.utcnow(),
        )
        db.add(assistant_msg)

        if conversation.title is None:
            conversation.title = question[:_TITLE_MAX_LEN]
            db.add(conversation)

        _touch_conversation(db, conversation)
        db.refresh(assistant_msg)

        return SendMessageResponse(
            message_id=assistant_msg.id,
            answer=no_context,
            sources=[],
        )

    # 5. Deduplicate sources
    seen: dict[int, float] = {}
    for item in results:
        rid = item["resource_id"]
        if rid not in seen or item["score"] > seen[rid]:
            seen[rid] = item["score"]

    sources = [
        ChatSource(resource_id=rid, score=round(score, 4))
        for rid, score in seen.items()
    ]

    # 6. Load bounded conversation history
    history = _load_bounded_history(
        db=db,
        conversation_id=conversation_id,
        limit_pairs=settings.CONVERSATION_HISTORY_LIMIT,
    )

    # 7. Generate answer
    answer = generate_answer_with_history(
        question=question,
        retrieved_chunks=results,
        history=history,
    )

    # 8. Persist messages
    user_msg = ChatMessage(
        conversation_id=conversation_id,
        role="user",
        content=question,
        created_at=datetime.utcnow(),
    )
    db.add(user_msg)
    db.flush()

    assistant_msg = ChatMessage(
        conversation_id=conversation_id,
        role="assistant",
        content=answer,
        created_at=datetime.utcnow(),
    )
    db.add(assistant_msg)
    db.flush()

    if conversation.title is None:
        conversation.title = question[:_TITLE_MAX_LEN]
        db.add(conversation)

    _touch_conversation(db, conversation)
    db.refresh(assistant_msg)

    return SendMessageResponse(
        message_id=assistant_msg.id,
        answer=answer,
        sources=sources,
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
    # 1. Load conversation + verify ownership
    conversation = (
        db.query(Conversation)
        .filter(Conversation.id == conversation_id)
        .first()
    )
    _assert_owned(conversation, current_user.id)

    # 2. Validate question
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

    # 3. Validate resource scope
    resource_id = conversation.resource_id
    if resource_id is not None:
        resource = (
            db.query(Resource)
            .filter(Resource.id == resource_id)
            .first()
        )
        if resource is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=(
                    f"Resource {resource_id} associated with this conversation "
                    "no longer exists."
                ),
            )

    # 4. Check LLM configuration (raise 503 if API key missing)
    if not settings.LLM_API_KEY:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "AI assistant is not configured. "
                "Set the LLM_API_KEY environment variable to enable it."
            ),
        )

    # 5. FAISS retrieval
    results = search_documents(
        query=question,
        top_k=5,
        resource_id=resource_id,
        db=db,
    )

    if not results:
        no_context = (
            "No relevant study material was found for your question."
            if resource_id is None
            else (
                f"No relevant content was found in resource {resource_id} "
                "for your question. The document may not have been indexed yet."
            )
        )
        # Save user message + no context assistant message
        user_msg = ChatMessage(
            conversation_id=conversation_id,
            role="user",
            content=question,
            created_at=datetime.utcnow(),
        )
        db.add(user_msg)

        assistant_msg = ChatMessage(
            conversation_id=conversation_id,
            role="assistant",
            content=no_context,
            created_at=datetime.utcnow(),
        )
        db.add(assistant_msg)

        if conversation.title is None:
            conversation.title = question[:_TITLE_MAX_LEN]
            db.add(conversation)

        _touch_conversation(db, conversation)
        db.refresh(assistant_msg)

        def no_context_generator():
            token_data = json.dumps({"text": no_context})
            yield f"event: token\ndata: {token_data}\n\n"
            complete_data = json.dumps({
                "message_id": assistant_msg.id,
                "sources": [],
            })
            yield f"event: complete\ndata: {complete_data}\n\n"

        return StreamingResponse(
            no_context_generator(),
            media_type="text/event-stream",
            headers={"Cache-Control": "no-cache", "Connection": "keep-alive"},
        )

    # 6. Deduplicate sources
    seen: dict[int, float] = {}
    for item in results:
        rid = item["resource_id"]
        if rid not in seen or item["score"] > seen[rid]:
            seen[rid] = item["score"]

    sources_list = [
        {"resource_id": rid, "score": round(score, 4)}
        for rid, score in seen.items()
    ]

    # 7. Save user question to DB before stream starts
    user_msg = ChatMessage(
        conversation_id=conversation_id,
        role="user",
        content=question,
        created_at=datetime.utcnow(),
    )
    db.add(user_msg)
    db.commit()

    # 8. Load bounded conversation history
    history = _load_bounded_history(
        db=db,
        conversation_id=conversation_id,
        limit_pairs=settings.CONVERSATION_HISTORY_LIMIT,
    )

    # 9. SSE generator closure
    def sse_event_generator():
        full_text = ""
        try:
            for text_fragment in generate_answer_with_history_stream(
                question=question,
                retrieved_chunks=results,
                history=history,
            ):
                full_text += text_fragment
                data_str = json.dumps({"text": text_fragment})
                yield f"event: token\ndata: {data_str}\n\n"

            # Stream completed 100% successfully -> persist complete assistant response
            db_sess = SessionLocal()
            try:
                assistant_msg = ChatMessage(
                    conversation_id=conversation_id,
                    role="assistant",
                    content=full_text.strip(),
                    created_at=datetime.utcnow(),
                )
                db_sess.add(assistant_msg)

                conv_obj = (
                    db_sess.query(Conversation)
                    .filter(Conversation.id == conversation_id)
                    .first()
                )
                if conv_obj:
                    if conv_obj.title is None:
                        conv_obj.title = question[:_TITLE_MAX_LEN]
                    conv_obj.updated_at = datetime.utcnow()
                    db_sess.add(conv_obj)

                db_sess.commit()
                db_sess.refresh(assistant_msg)
                msg_id = assistant_msg.id
            finally:
                db_sess.close()

            complete_str = json.dumps({
                "message_id": msg_id,
                "sources": sources_list,
            })
            yield f"event: complete\ndata: {complete_str}\n\n"

        except Exception as exc:
            err_str = json.dumps({"message": str(exc)})
            yield f"event: error\ndata: {err_str}\n\n"

    return StreamingResponse(
        sse_event_generator(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "Connection": "keep-alive"},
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
    conversation = (
        db.query(Conversation)
        .filter(Conversation.id == conversation_id)
        .first()
    )
    _assert_owned(conversation, current_user.id)

    db.delete(conversation)
    db.commit()

    return {
        "success": True,
        "message": "Conversation deleted successfully.",
    }
