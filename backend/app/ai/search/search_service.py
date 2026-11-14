from sqlalchemy.orm import Session

from app.ai.embeddings.embedder import embedder
from app.ai.vector_store.faiss_store import vector_store
from app.db.models import Resource


def search_documents(
    query: str,
    top_k: int = 5,
    resource_id: int | None = None,
    db: Session | None = None,
):
    if not query.strip():
        return []

    query_embedding = embedder.encode([query])[0]

    active_ids = None
    if db is not None:
        active_ids = {r[0] for r in db.query(Resource.id).all()}

    results = vector_store.search(
        embedding=query_embedding,
        top_k=top_k,
        resource_id=resource_id,
        active_resource_ids=active_ids,
    )

    return results