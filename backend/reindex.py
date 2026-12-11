"""
Rebuild the FAISS vector store from the text already stored in the database.

Run this after changing chunking or the embedding model, or if the vector store
was lost or reports itself inconsistent. It does not re-read PDFs or run OCR.

Usage (from the backend/ folder, with the server stopped):
    python reindex.py
"""

import os
import sys
from pathlib import Path

from dotenv import load_dotenv

load_dotenv()

# If the existing store is corrupt, FAISSStore() refuses to load it; move it
# aside first so the rebuild can start from an empty store.
store_dir = Path(os.environ.get("VECTOR_STORE_DIR", "vector_store"))
index_file, meta_file = store_dir / "resources.index", store_dir / "metadata.json"
if "--force" in sys.argv:
    for f in (index_file, meta_file):
        if f.exists():
            f.rename(f.with_suffix(f.suffix + ".bak"))

from sqlalchemy.orm import undefer  # noqa: E402

from app.ai.processing.indexer import index_document  # noqa: E402
from app.ai.vector_store.faiss_store import vector_store  # noqa: E402
from app.db.database import SessionLocal  # noqa: E402
from app.db.models import Resource  # noqa: E402


def main() -> None:
    db = SessionLocal()
    try:
        resources = (
            db.query(Resource)
            .options(undefer(Resource.extracted_text))
            .order_by(Resource.id)
            .all()
        )
        vector_store.reset()

        total_chunks = 0
        skipped = 0
        for resource in resources:
            text = resource.extracted_text or ""
            if not text.strip():
                skipped += 1
                continue
            count = index_document(resource_id=resource.id, text=text)
            total_chunks += count
            print(f"  #{resource.id:<5} {count:>4} chunks  {resource.title[:60]}")

        print(
            f"Reindexed {len(resources) - skipped} resources into {total_chunks} chunks "
            f"({skipped} had no extracted text). Store: {store_dir.resolve()}"
        )
    finally:
        db.close()


if __name__ == "__main__":
    main()
