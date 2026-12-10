from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field
from app.schemas.resource import ResourceResponse


class CollectionCreate(BaseModel):
    """Payload to create a new collection."""

    title: str = Field(..., min_length=1, max_length=200)
    description: str | None = Field(None, max_length=2000)


class CollectionUpdate(BaseModel):
    """Payload to update an existing collection."""

    title: str | None = Field(None, min_length=1, max_length=200)
    description: str | None = Field(None, max_length=2000)


class CollectionItemAdd(BaseModel):
    """Payload to add a resource to a collection."""

    resource_id: int


class CollectionResponse(BaseModel):
    """Summary of a collection for lists."""

    id: int
    user_id: int
    title: str
    description: str | None
    created_at: datetime
    updated_at: datetime
    item_count: int = 0

    model_config = ConfigDict(from_attributes=True)


class CollectionDetailResponse(CollectionResponse):
    """Detailed view of a collection including contained resources."""

    resources: list[ResourceResponse] = []


class ResourceMembershipsResponse(BaseModel):
    """List of collection IDs containing a specific resource."""

    resource_id: int
    collection_ids: list[int]
