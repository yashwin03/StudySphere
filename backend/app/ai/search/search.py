from fastapi import APIRouter, Depends
from pydantic import BaseModel

from app.core.auth_dependency import get_current_user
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
):
    results = search_documents(
        query=request.query,
        top_k=request.top_k,
    )

    return {
        "query": request.query,
        "results": results,
    }