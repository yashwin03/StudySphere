"""
Collections router — /api/v1/collections/

Endpoints:
    POST   /                                            – Create collection
    GET    /                                            – List user's collections
    GET    /{collection_id}                             – Get collection detail + resource list
    PATCH  /{collection_id}                             – Update collection title/description
    DELETE /{collection_id}                             – Delete collection
    POST   /{collection_id}/items                       – Add resource to collection (idempotent)
    DELETE /{collection_id}/items/{resource_id}         – Remove resource from collection
    GET    /resource-memberships/{resource_id}         – List user's collection IDs containing resource
"""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

from app.core.auth_dependency import get_current_user
from app.db.database import get_db
from app.db.models import Collection, CollectionItem, Resource
from app.schemas.collection import (
    CollectionCreate,
    CollectionUpdate,
    CollectionItemAdd,
    CollectionResponse,
    CollectionDetailResponse,
    ResourceMembershipsResponse,
)
from app.schemas.resource import ResourceResponse


router = APIRouter(
    prefix="/collections",
    tags=["Collections"],
)


def _get_user_collection(db: Session, collection_id: int, user_id: int) -> Collection:
    """Helper to fetch a collection and enforce ownership."""
    collection = db.query(Collection).filter(Collection.id == collection_id).first()
    if not collection:
        raise HTTPException(status_code=404, detail="Collection not found.")
    if collection.user_id != user_id:
        raise HTTPException(status_code=403, detail="Not authorized to access this collection.")
    return collection


# ---------------------------------------------------------------------------
# POST /collections/ — Create collection
# ---------------------------------------------------------------------------
@router.post(
    "/",
    response_model=CollectionResponse,
    status_code=201,
)
def create_collection(
    data: CollectionCreate,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Create a new resource collection for the current user."""

    title = data.title.strip()
    if not title:
        raise HTTPException(status_code=422, detail="Collection title cannot be empty.")

    collection = Collection(
        user_id=current_user.id,
        title=title,
        description=data.description.strip() if data.description else None,
    )
    db.add(collection)
    db.commit()
    db.refresh(collection)

    return CollectionResponse(
        id=collection.id,
        user_id=collection.user_id,
        title=collection.title,
        description=collection.description,
        created_at=collection.created_at,
        updated_at=collection.updated_at,
        item_count=0,
    )


# ---------------------------------------------------------------------------
# GET /collections/ — List user's collections
# ---------------------------------------------------------------------------
@router.get(
    "/",
    response_model=list[CollectionResponse],
)
def list_collections(
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List all collections owned by the current user, newest first."""

    collections = (
        db.query(Collection)
        .filter(Collection.user_id == current_user.id)
        .order_by(Collection.updated_at.desc())
        .all()
    )

    counts = dict(
        db.query(CollectionItem.collection_id, func.count(CollectionItem.id))
        .filter(CollectionItem.collection_id.in_([c.id for c in collections]))
        .group_by(CollectionItem.collection_id)
        .all()
    ) if collections else {}

    result = []
    for c in collections:
        item_count = counts.get(c.id, 0)
        result.append(
            CollectionResponse(
                id=c.id,
                user_id=c.user_id,
                title=c.title,
                description=c.description,
                created_at=c.created_at,
                updated_at=c.updated_at,
                item_count=item_count,
            )
        )

    return result


# ---------------------------------------------------------------------------
# GET /collections/{collection_id} — Get collection detail + resource list
# ---------------------------------------------------------------------------
@router.get(
    "/{collection_id}",
    response_model=CollectionDetailResponse,
)
def get_collection(
    collection_id: int,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get collection details and all contained resources (owner only)."""

    collection = _get_user_collection(db, collection_id, current_user.id)

    rows = (
        db.query(Resource)
        .join(CollectionItem, CollectionItem.resource_id == Resource.id)
        .filter(CollectionItem.collection_id == collection.id)
        .order_by(CollectionItem.added_at.desc())
        .all()
    )
    resources = [ResourceResponse.model_validate(r) for r in rows]

    return CollectionDetailResponse(
        id=collection.id,
        user_id=collection.user_id,
        title=collection.title,
        description=collection.description,
        created_at=collection.created_at,
        updated_at=collection.updated_at,
        item_count=len(resources),
        resources=resources,
    )


# ---------------------------------------------------------------------------
# PATCH /collections/{collection_id} — Update collection
# ---------------------------------------------------------------------------
@router.patch(
    "/{collection_id}",
    response_model=CollectionResponse,
)
def update_collection(
    collection_id: int,
    data: CollectionUpdate,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Update collection title or description (owner only)."""

    collection = _get_user_collection(db, collection_id, current_user.id)

    if data.title is not None:
        new_title = data.title.strip()
        if not new_title:
            raise HTTPException(status_code=422, detail="Collection title cannot be empty.")
        collection.title = new_title

    if data.description is not None:
        collection.description = data.description.strip() if data.description else None

    db.commit()
    db.refresh(collection)

    item_count = db.query(CollectionItem).filter(CollectionItem.collection_id == collection.id).count()

    return CollectionResponse(
        id=collection.id,
        user_id=collection.user_id,
        title=collection.title,
        description=collection.description,
        created_at=collection.created_at,
        updated_at=collection.updated_at,
        item_count=item_count,
    )


# ---------------------------------------------------------------------------
# DELETE /collections/{collection_id} — Delete collection
# ---------------------------------------------------------------------------
@router.delete(
    "/{collection_id}",
    status_code=200,
)
def delete_collection(
    collection_id: int,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Delete a collection (owner only). Does NOT delete the underlying resources."""

    collection = _get_user_collection(db, collection_id, current_user.id)

    db.delete(collection)
    db.commit()

    return {
        "success": True,
        "message": "Collection deleted successfully.",
        "collection_id": collection_id,
    }


# ---------------------------------------------------------------------------
# POST /collections/{collection_id}/items — Add resource to collection
# ---------------------------------------------------------------------------
@router.post(
    "/{collection_id}/items",
    status_code=200,
)
def add_item_to_collection(
    collection_id: int,
    data: CollectionItemAdd,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Add a resource to a collection (owner only, idempotent)."""

    collection = _get_user_collection(db, collection_id, current_user.id)

    # Verify resource exists
    resource = db.query(Resource).filter(Resource.id == data.resource_id).first()
    if not resource:
        raise HTTPException(status_code=404, detail="Resource not found.")

    # Check if already added
    existing = (
        db.query(CollectionItem)
        .filter(
            CollectionItem.collection_id == collection.id,
            CollectionItem.resource_id == data.resource_id,
        )
        .first()
    )

    if not existing:
        item = CollectionItem(collection_id=collection.id, resource_id=data.resource_id)
        db.add(item)
        try:
            db.commit()
        except IntegrityError:
            db.rollback()

    item_count = db.query(CollectionItem).filter(CollectionItem.collection_id == collection.id).count()

    return {
        "success": True,
        "message": "Resource added to collection.",
        "collection_id": collection.id,
        "resource_id": data.resource_id,
        "item_count": item_count,
    }


# ---------------------------------------------------------------------------
# DELETE /collections/{collection_id}/items/{resource_id} — Remove resource
# ---------------------------------------------------------------------------
@router.delete(
    "/{collection_id}/items/{resource_id}",
    status_code=200,
)
def remove_item_from_collection(
    collection_id: int,
    resource_id: int,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Remove a resource from a collection (owner only)."""

    collection = _get_user_collection(db, collection_id, current_user.id)

    item = (
        db.query(CollectionItem)
        .filter(
            CollectionItem.collection_id == collection.id,
            CollectionItem.resource_id == resource_id,
        )
        .first()
    )

    if not item:
        raise HTTPException(status_code=404, detail="Resource not found in this collection.")

    db.delete(item)
    db.commit()

    item_count = db.query(CollectionItem).filter(CollectionItem.collection_id == collection.id).count()

    return {
        "success": True,
        "message": "Resource removed from collection.",
        "collection_id": collection.id,
        "resource_id": resource_id,
        "item_count": item_count,
    }


# ---------------------------------------------------------------------------
# GET /collections/resource-memberships/{resource_id} — Resource memberships
# ---------------------------------------------------------------------------
@router.get(
    "/resource-memberships/{resource_id}",
    response_model=ResourceMembershipsResponse,
)
def get_resource_memberships(
    resource_id: int,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List collection IDs belonging to the current user that contain a specific resource."""

    user_collection_ids = [
        c.id for c in db.query(Collection.id).filter(Collection.user_id == current_user.id).all()
    ]

    if not user_collection_ids:
        return ResourceMembershipsResponse(resource_id=resource_id, collection_ids=[])

    items = (
        db.query(CollectionItem.collection_id)
        .filter(
            CollectionItem.resource_id == resource_id,
            CollectionItem.collection_id.in_(user_collection_ids),
        )
        .all()
    )

    return ResourceMembershipsResponse(
        resource_id=resource_id,
        collection_ids=[i.collection_id for i in items],
    )
