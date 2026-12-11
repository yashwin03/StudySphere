from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.auth_dependency import get_current_user
from app.core.config import settings
from app.db.database import get_db
from app.ai.search.search_service import search_documents
from app.db.models import Resource


router = APIRouter(
    prefix="/search",
    tags=["Search"],
)


class SearchRequest(BaseModel):
    query: str = Field(..., max_length=500)
    top_k: int = Field(default=5, ge=1, le=settings.SEARCH_MAX_TOP_K)


@router.post("/")
def search(
    request: SearchRequest,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Semantic search over every indexed chunk; each hit carries its resource's title."""
    results = search_documents(
        query=request.query,
        top_k=request.top_k,
        db=db,
    )

    ids = {r["resource_id"] for r in results}
    titles = (
        dict(db.query(Resource.id, Resource.title).filter(Resource.id.in_(ids)).all())
        if ids else {}
    )

    return {
        "query": request.query,
        "results": [
            {**r, "title": titles.get(r["resource_id"])}
            for r in results
        ],
    }
