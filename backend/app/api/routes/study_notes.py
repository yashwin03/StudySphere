"""
Study Notes API  —  /api/v1/study-notes/

Implements study note creation, listing, updating, deletion, and scoping.

Endpoints:
    POST   /api/v1/study-notes/           Create note
    GET    /api/v1/study-notes/           List user notes (with optional filtering)
    GET    /api/v1/study-notes/{id}       Get single note detail
    PATCH  /api/v1/study-notes/{id}       Update note title/content/pinned/tags
    DELETE /api/v1/study-notes/{id}       Delete note

Security:
    JWT authentication required for all endpoints.
    User ownership strictly enforced (`note.user_id == current_user.id`).
    Foreign key references (`conversation_id`, `resource_id`) validated if supplied.
"""

import json
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.auth_dependency import get_current_user
from app.db.database import get_db
from app.db.models import Conversation, Resource, StudyNote, User
from app.schemas.study_note import (
    StudyNoteCreate,
    StudyNoteResponse,
    StudyNoteUpdate,
)

router = APIRouter(prefix="/study-notes", tags=["Study Notes"])

_DEFAULT_TITLE_LEN = 80


def _assert_note_owned(note: StudyNote | None, user_id: int) -> StudyNote:
    """Raise 404 if note does not exist; 403 if owned by another user."""
    if note is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Study note not found.",
        )
    if note.user_id != user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied.",
        )
    return note


def _encode_tags(tags: list[str] | None) -> str | None:
    """Serialize tags list to JSON string for DB storage."""
    if tags is None:
        return None
    # Filter empty strings and duplicates
    clean = list(dict.fromkeys(t.strip() for t in tags if t.strip()))
    return json.dumps(clean) if clean else None


# ---------------------------------------------------------------------------
# POST /api/v1/study-notes/
# ---------------------------------------------------------------------------

@router.post(
    "/",
    response_model=StudyNoteResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new study note",
)
def create_study_note(
    payload: StudyNoteCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # 1. Validate content non-empty
    content = payload.content.strip()
    if not content:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Study note content must not be empty or whitespace only.",
        )

    # 2. Validate conversation_id ownership if provided
    if payload.conversation_id is not None:
        conv = (
            db.query(Conversation)
            .filter(Conversation.id == payload.conversation_id)
            .first()
        )
        if conv is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Conversation {payload.conversation_id} not found.",
            )
        if conv.user_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Cannot associate note with a conversation belonging to another user.",
            )

    # 3. Validate resource_id existence if provided
    if payload.resource_id is not None:
        res = (
            db.query(Resource)
            .filter(Resource.id == payload.resource_id)
            .first()
        )
        if res is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Resource {payload.resource_id} not found.",
            )

    # 4. Generate title if not supplied
    title = (payload.title or "").strip()
    if not title:
        first_line = content.split("\n")[0].strip()
        title = (first_line[:_DEFAULT_TITLE_LEN] + "...") if len(first_line) > _DEFAULT_TITLE_LEN else (first_line or "Untitled Study Note")

    note = StudyNote(
        user_id=current_user.id,
        conversation_id=payload.conversation_id,
        resource_id=payload.resource_id,
        title=title[:200],
        content=content,
        pinned=payload.pinned,
        tags=_encode_tags(payload.tags),
        created_at=datetime.utcnow(),
        updated_at=datetime.utcnow(),
    )
    db.add(note)
    db.commit()
    db.refresh(note)

    return note


# ---------------------------------------------------------------------------
# GET /api/v1/study-notes/
# ---------------------------------------------------------------------------

@router.get(
    "/",
    response_model=list[StudyNoteResponse],
    summary="List authenticated user's study notes",
)
def list_study_notes(
    resource_id: int | None = None,
    conversation_id: int | None = None,
    pinned: bool | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(StudyNote).filter(StudyNote.user_id == current_user.id)

    if resource_id is not None:
        query = query.filter(StudyNote.resource_id == resource_id)

    if conversation_id is not None:
        query = query.filter(StudyNote.conversation_id == conversation_id)

    if pinned is not None:
        query = query.filter(StudyNote.pinned == pinned)

    notes = query.order_by(StudyNote.pinned.desc(), StudyNote.updated_at.desc()).all()
    return notes


# ---------------------------------------------------------------------------
# GET /api/v1/study-notes/{note_id}
# ---------------------------------------------------------------------------

@router.get(
    "/{note_id}",
    response_model=StudyNoteResponse,
    summary="Get a single study note by ID",
)
def get_study_note(
    note_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    note = db.query(StudyNote).filter(StudyNote.id == note_id).first()
    _assert_note_owned(note, current_user.id)
    return note


# ---------------------------------------------------------------------------
# PATCH /api/v1/study-notes/{note_id}
# ---------------------------------------------------------------------------

@router.patch(
    "/{note_id}",
    response_model=StudyNoteResponse,
    summary="Update a study note title, content, pinned state, and/or tags",
)
def update_study_note(
    note_id: int,
    payload: StudyNoteUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    note = db.query(StudyNote).filter(StudyNote.id == note_id).first()
    _assert_note_owned(note, current_user.id)

    if payload.title is not None:
        new_title = payload.title.strip()
        if new_title:
            note.title = new_title[:200]

    if payload.content is not None:
        new_content = payload.content.strip()
        if not new_content:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Study note content cannot be empty.",
            )
        note.content = new_content

    if payload.pinned is not None:
        note.pinned = payload.pinned

    if payload.tags is not None:
        note.tags = _encode_tags(payload.tags)

    note.updated_at = datetime.now(timezone.utc).replace(tzinfo=None)
    db.add(note)
    db.commit()
    db.refresh(note)

    return note


# ---------------------------------------------------------------------------
# DELETE /api/v1/study-notes/{note_id}
# ---------------------------------------------------------------------------

@router.delete(
    "/{note_id}",
    summary="Delete a study note",
)
def delete_study_note(
    note_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    note = db.query(StudyNote).filter(StudyNote.id == note_id).first()
    _assert_note_owned(note, current_user.id)

    db.delete(note)
    db.commit()

    return {
        "success": True,
        "message": "Study note deleted successfully.",
    }
