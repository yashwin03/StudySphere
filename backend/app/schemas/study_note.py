"""
Pydantic schemas for the Study Notes API.
"""

import json
from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, Field, field_validator


class StudyNoteCreate(BaseModel):
    title: str | None = Field(
        default=None,
        max_length=200,
        description="Optional title for the study note.",
    )
    content: str = Field(
        ...,
        min_length=1,
        max_length=50000,
        description="Text content of the study note.",
    )
    conversation_id: int | None = Field(
        default=None,
        description="Optional origin conversation ID.",
    )
    resource_id: int | None = Field(
        default=None,
        description="Optional origin resource ID.",
    )
    pinned: bool = Field(
        default=False,
        description="Whether the note is pinned.",
    )
    tags: List[str] | None = Field(
        default=None,
        description="Optional list of tag strings.",
    )


class StudyNoteUpdate(BaseModel):
    title: str | None = Field(
        default=None,
        max_length=200,
        description="Updated title for the note.",
    )
    content: str | None = Field(
        default=None,
        min_length=1,
        max_length=50000,
        description="Updated content for the note.",
    )
    pinned: bool | None = Field(
        default=None,
        description="Updated pinned state.",
    )
    tags: List[str] | None = Field(
        default=None,
        description="Updated list of tags (empty list clears all tags).",
    )


class StudyNoteResponse(BaseModel):
    id: int
    user_id: int
    conversation_id: int | None
    resource_id: int | None
    title: str
    content: str
    pinned: bool
    tags: List[str] | None
    created_at: datetime
    updated_at: datetime

    @field_validator("tags", mode="before")
    @classmethod
    def parse_tags(cls, v):
        """Deserialize JSON-encoded tags string from DB into a Python list."""
        if v is None:
            return None
        if isinstance(v, list):
            return v
        if isinstance(v, str):
            try:
                parsed = json.loads(v)
                return parsed if isinstance(parsed, list) else None
            except (json.JSONDecodeError, ValueError):
                return None
        return None

    class Config:
        from_attributes = True
