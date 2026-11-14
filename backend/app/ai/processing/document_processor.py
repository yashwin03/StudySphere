from app.ai.processing.text_processor import (
    clean_text,
    chunk_text,
)


def process_document(text: str) -> list[str]:
    """
    Clean extracted document text and split it
    into overlapping chunks.
    """

    cleaned_text = clean_text(text)

    if not cleaned_text:
        return []

    return chunk_text(cleaned_text)