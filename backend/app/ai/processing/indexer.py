from app.ai.embeddings.embedder import embedder
from app.ai.processing.document_processor import process_document
from app.ai.vector_store.faiss_store import vector_store


def index_document(
    resource_id: int,
    text: str,
) -> int:
    chunks = process_document(text)

    if not chunks:
        return 0

    embeddings = embedder.encode(chunks)

    vector_store.add_embeddings(
        embeddings=embeddings,
        resource_id=resource_id,
        chunks=chunks,
    )

    return len(chunks)