from sqlalchemy.orm import Session

from app.ai.embeddings.embedder import embedder
from app.ai.vector_store.faiss_store import vector_store
from app.core.config import settings
from app.db.models import Resource


def search_documents(
    query: str,
    top_k: int = 5,
    resource_id: int | None = None,
    db: Session | None = None,
    min_score: float | None = None,
):
    """
    Embed the query and return the most similar chunks, best first.

    Chunks scoring below `min_score` (default: settings.SEARCH_MIN_SCORE) are
    dropped, so an unrelated question yields no context instead of the
    least-bad chunks in the library.
    """
    if not query.strip():
        return []

    top_k = max(1, min(int(top_k), settings.SEARCH_MAX_TOP_K))
    if min_score is None:
        min_score = settings.SEARCH_MIN_SCORE

    query_embedding = embedder.encode([query])[0]

    active_ids = None
    if db is not None:
        active_ids = {r[0] for r in db.query(Resource.id).all()}

    return vector_store.search(
        embedding=query_embedding,
        top_k=top_k,
        resource_id=resource_id,
        active_resource_ids=active_ids,
        min_score=min_score,
    )
