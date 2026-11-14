"""
Bookmarks router — /api/v1/bookmarks/

Endpoints:
    POST   /                        – add bookmark (idempotent)
    DELETE /{resource_id}           – remove bookmark
    GET    /                        – list bookmarked resources (ResourceResponse)
    GET    /ids                     – list bookmarked resource IDs only
    GET    /status/{resource_id}    – check if a specific resource is bookmarked
"""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

from app.core.auth_dependency import get_current_user
from app.db.database import get_db
from app.db.models import Bookmark, Resource
from app.schemas.bookmark import (
    BookmarkResponse,
    BookmarkStatusResponse,
    BookmarkedIdsResponse,
)
from app.schemas.resource import ResourceResponse


router = APIRouter(
    prefix="/bookmarks",
    tags=["Bookmarks"],
)


# ---------------------------------------------------------------------------
# POST /bookmarks/ — add a bookmark (idempotent)
# ---------------------------------------------------------------------------
@router.post(
    "/",
    response_model=BookmarkStatusResponse,
    status_code=200,
)
def add_bookmark(
    resource_id: int,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Bookmark a resource. Returns 200 even if already bookmarked (idempotent)."""

    # Verify resource exists
    resource = db.query(Resource).filter(Resource.id == resource_id).first()
    if not resource:
        raise HTTPException(status_code=404, detail="Resource not found.")

    # Check if already bookmarked
    existing = (
        db.query(Bookmark)
        .filter(Bookmark.user_id == current_user.id, Bookmark.resource_id == resource_id)
        .first()
    )
    if existing:
        return BookmarkStatusResponse(
            resource_id=resource_id,
            is_bookmarked=True,
            bookmark_id=existing.id,
        )

    bookmark = Bookmark(user_id=current_user.id, resource_id=resource_id)
    db.add(bookmark)

    try:
        db.commit()
        db.refresh(bookmark)
    except IntegrityError:
        db.rollback()
        # Race condition — bookmark was created by a concurrent request; fetch it
        existing = (
            db.query(Bookmark)
            .filter(Bookmark.user_id == current_user.id, Bookmark.resource_id == resource_id)
            .first()
        )
        return BookmarkStatusResponse(
            resource_id=resource_id,
            is_bookmarked=True,
            bookmark_id=existing.id if existing else None,
        )

    return BookmarkStatusResponse(
        resource_id=resource_id,
        is_bookmarked=True,
        bookmark_id=bookmark.id,
    )


# ---------------------------------------------------------------------------
# DELETE /bookmarks/{resource_id} — remove a bookmark
# ---------------------------------------------------------------------------
@router.delete(
    "/{resource_id}",
    status_code=200,
)
def remove_bookmark(
    resource_id: int,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Remove a bookmark. Returns 404 if the bookmark does not exist."""

    bookmark = (
        db.query(Bookmark)
        .filter(Bookmark.user_id == current_user.id, Bookmark.resource_id == resource_id)
        .first()
    )
    if not bookmark:
        raise HTTPException(status_code=404, detail="Bookmark not found.")

    db.delete(bookmark)
    db.commit()

    return {
        "success": True,
        "message": "Bookmark removed.",
        "resource_id": resource_id,
        "is_bookmarked": False,
    }


# ---------------------------------------------------------------------------
# GET /bookmarks/ — list user's bookmarked resources
# ---------------------------------------------------------------------------
@router.get(
    "/",
    response_model=list[ResourceResponse],
)
def list_bookmarks(
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Return all resources bookmarked by the current user, newest first."""

    bookmarks = (
        db.query(Bookmark)
        .filter(Bookmark.user_id == current_user.id)
        .order_by(Bookmark.created_at.desc())
        .all()
    )

    resources = []
    for b in bookmarks:
        resource = db.query(Resource).filter(Resource.id == b.resource_id).first()
        if resource:
            resources.append(resource)

    return resources


# ---------------------------------------------------------------------------
# GET /bookmarks/ids — list bookmarked resource IDs (bulk status seed)
# ---------------------------------------------------------------------------
@router.get(
    "/ids",
    response_model=BookmarkedIdsResponse,
)
def get_bookmarked_ids(
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Return the list of resource IDs the current user has bookmarked."""

    bookmarks = (
        db.query(Bookmark.resource_id)
        .filter(Bookmark.user_id == current_user.id)
        .all()
    )
    return BookmarkedIdsResponse(bookmarked_ids=[b.resource_id for b in bookmarks])


# ---------------------------------------------------------------------------
# GET /bookmarks/status/{resource_id} — check bookmark status
# ---------------------------------------------------------------------------
@router.get(
    "/status/{resource_id}",
    response_model=BookmarkStatusResponse,
)
def get_bookmark_status(
    resource_id: int,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Check whether the current user has bookmarked a specific resource."""

    bookmark = (
        db.query(Bookmark)
        .filter(Bookmark.user_id == current_user.id, Bookmark.resource_id == resource_id)
        .first()
    )

    return BookmarkStatusResponse(
        resource_id=resource_id,
        is_bookmarked=bookmark is not None,
        bookmark_id=bookmark.id if bookmark else None,
    )
