"""
Pydantic schemas for the multi-turn Conversation and ChatMessage API.
"""

from datetime import datetime

from pydantic import BaseModel, Field

from app.schemas.chat import ChatSource


# ---------------------------------------------------------------------------
# Conversation schemas
# ---------------------------------------------------------------------------

class ConversationCreate(BaseModel):
    resource_id: int | None = Field(
        default=None,
        description=(
            "Associate this conversation with a specific resource. "
            "null = general cross-library conversation."
        ),
    )


class ConversationResponse(BaseModel):
    id: int
    user_id: int
    resource_id: int | None
    title: str | None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


# ---------------------------------------------------------------------------
# ChatMessage schemas
# ---------------------------------------------------------------------------

class MessageResponse(BaseModel):
    id: int
    role: str
    content: str
    created_at: datetime

    class Config:
        from_attributes = True


class ConversationDetail(BaseModel):
    """Full conversation with all messages ordered by created_at."""
    id: int
    user_id: int
    resource_id: int | None
    title: str | None
    created_at: datetime
    updated_at: datetime
    messages: list[MessageResponse]

    class Config:
        from_attributes = True


# ---------------------------------------------------------------------------
# Message send schemas
# ---------------------------------------------------------------------------

class SendMessageRequest(BaseModel):
    question: str = Field(
        ...,
        min_length=1,
        description="The student's question for this turn.",
    )


class SendMessageResponse(BaseModel):
    message_id: int
    answer: str
    sources: list[ChatSource]
