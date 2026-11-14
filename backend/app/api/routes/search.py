from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.auth_dependency import get_current_user
from app.db.database import get_db
from app.ai.search.search_service import search_documents


router = APIRouter(
    prefix="/search",
    tags=["Search"],
)


class SearchRequest(BaseModel):
    query: str
    top_k: int = 5


@router.post("/")
def search(
    request: SearchRequest,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    results = search_documents(
        query=request.query,
        top_k=request.top_k,
        db=db,
    )

    return {
        "query": request.query,
        "results": results,
    }