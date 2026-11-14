from datetime import datetime

from pydantic import BaseModel, ConfigDict


class BookmarkResponse(BaseModel):
    """Full bookmark record returned from the API."""

    id: int
    user_id: int
    resource_id: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class BookmarkStatusResponse(BaseModel):
    """Lightweight response for checking whether a resource is bookmarked."""

    resource_id: int
    is_bookmarked: bool
    bookmark_id: int | None = None


class BookmarkedIdsResponse(BaseModel):
    """Bulk list of resource IDs bookmarked by the current user."""

    bookmarked_ids: list[int]
