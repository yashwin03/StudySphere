from app.ai.embeddings.embedder import embedder
from app.ai.processing.document_processor import process_document
from app.ai.vector_store.faiss_store import vector_store


def _fit_to_model(chunks: list[str]) -> list[str]:
    """
    Split any chunk the embedding model would truncate.

    Word-based chunking is sized for typical prose, but dense text (formulas,
    code, tables) uses more word-pieces per word. Anything past the model's
    limit would be silently ignored, so halve such chunks until they fit.
    """
    tokenizer = embedder.model.tokenizer
    limit = embedder.model.max_seq_length

    fitted: list[str] = []
    pending = list(reversed(chunks))
    while pending:
        chunk = pending.pop()
        words = chunk.split()
        if len(words) <= 1 or len(tokenizer(chunk)["input_ids"]) <= limit:
            fitted.append(chunk)
            continue
        middle = len(words) // 2
        pending.append(" ".join(words[middle:]))
        pending.append(" ".join(words[:middle]))
    return fitted


def index_document(
    resource_id: int,
    text: str,
) -> int:
    chunks = _fit_to_model(process_document(text))

    if not chunks:
        return 0

    embeddings = embedder.encode(chunks)

    vector_store.add_embeddings(
        embeddings=embeddings,
        resource_id=resource_id,
        chunks=chunks,
    )

    return len(chunks)
