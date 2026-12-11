from pathlib import Path
import json
import os
import tempfile
import threading

import faiss
import numpy as np


VECTOR_DIMENSION = 384

VECTOR_STORE_DIR = Path(os.environ.get("VECTOR_STORE_DIR", "vector_store"))
VECTOR_STORE_DIR.mkdir(
    parents=True,
    exist_ok=True,
)

INDEX_PATH = VECTOR_STORE_DIR / "resources.index"
METADATA_PATH = VECTOR_STORE_DIR / "metadata.json"


def _atomic_write_bytes(path: Path, data: bytes) -> None:
    """Write to a temp file in the same directory, then rename over the target."""
    fd, tmp = tempfile.mkstemp(dir=path.parent, prefix=path.name, suffix=".tmp")
    try:
        with os.fdopen(fd, "wb") as handle:
            handle.write(data)
        os.replace(tmp, path)
    except BaseException:
        Path(tmp).unlink(missing_ok=True)
        raise


class FAISSStore:
    """
    Flat inner-product index (cosine similarity on normalized vectors) plus a
    parallel metadata list. Invariant: metadata[i] describes the vector at
    position i of the index, and metadata[i]["index"] == i.

    A single process-wide lock guards every read and write, because uploads and
    deletes run on FastAPI's worker threads.

    This store lives in process memory, so run the API with ONE worker process.
    """

    def __init__(self):
        self._lock = threading.RLock()
        self.index = self._load_index()
        self.metadata = self._load_metadata()
        if self.index.ntotal != len(self.metadata):
            # Index and metadata drifted apart (e.g. a crash between the two
            # writes in an older version). Positions can no longer be trusted.
            raise RuntimeError(
                f"Vector store at {VECTOR_STORE_DIR} is inconsistent: "
                f"{self.index.ntotal} vectors but {len(self.metadata)} metadata entries. "
                "Rebuild it with: python reindex.py"
            )

    # ------------------------------------------------------------------ io

    def _load_index(self):
        if INDEX_PATH.exists():
            return faiss.read_index(str(INDEX_PATH))
        return faiss.IndexFlatIP(VECTOR_DIMENSION)

    def _load_metadata(self):
        if METADATA_PATH.exists():
            with open(METADATA_PATH, "r", encoding="utf-8") as file:
                return json.load(file)
        return []

    def _persist(self):
        index_bytes = faiss.serialize_index(self.index).tobytes()
        _atomic_write_bytes(INDEX_PATH, index_bytes)
        _atomic_write_bytes(
            METADATA_PATH,
            json.dumps(self.metadata, ensure_ascii=False, indent=2).encode("utf-8"),
        )

    # -------------------------------------------------------------- writes

    def add_embeddings(
        self,
        embeddings,
        resource_id: int,
        chunks: list[str],
    ):
        if len(embeddings) == 0:
            return

        vectors = np.asarray(embeddings, dtype="float32")

        with self._lock:
            start_index = self.index.ntotal
            self.index.add(vectors)

            for offset, chunk in enumerate(chunks):
                self.metadata.append(
                    {
                        "index": start_index + offset,
                        "resource_id": resource_id,
                        "chunk": chunk,
                    }
                )

            self._persist()

    def _remove_where(self, should_remove) -> int:
        """Drop vectors whose metadata matches; no re-embedding needed."""
        positions = [
            i for i, item in enumerate(self.metadata) if should_remove(item)
        ]
        if not positions:
            return 0

        # IndexFlat.remove_ids shifts the remaining vectors down while keeping
        # their relative order, so the surviving metadata keeps lining up.
        self.index.remove_ids(np.asarray(positions, dtype="int64"))

        removed = set(positions)
        survivors = [
            item for i, item in enumerate(self.metadata) if i not in removed
        ]
        self.metadata = [
            {**item, "index": new_position}
            for new_position, item in enumerate(survivors)
        ]
        self._persist()
        return len(positions)

    def delete_resource_vectors(self, resource_id: int) -> int:
        """Remove every vector belonging to a resource. Idempotent."""
        with self._lock:
            return self._remove_where(
                lambda item: item.get("resource_id") == resource_id
            )

    def sync_with_active_resources(self, active_resource_ids: set[int]) -> int:
        """Prune vectors whose resource no longer exists in the database."""
        with self._lock:
            return self._remove_where(
                lambda item: item.get("resource_id") not in active_resource_ids
            )

    def reset(self):
        """Empty the store (used by the reindex script)."""
        with self._lock:
            self.index = faiss.IndexFlatIP(VECTOR_DIMENSION)
            self.metadata = []
            self._persist()

    # --------------------------------------------------------------- reads

    def search(
        self,
        embedding,
        top_k: int = 5,
        resource_id: int | None = None,
        active_resource_ids: set[int] | None = None,
        min_score: float | None = None,
    ):
        query = np.asarray([embedding], dtype="float32")

        with self._lock:
            total = self.index.ntotal
            if total == 0 or top_k <= 0:
                return []

            filtering = resource_id is not None or active_resource_ids is not None
            # A flat index scores every vector anyway, so asking for all of them
            # when filtering costs little and guarantees a scoped search sees
            # every chunk of its resource, not just the global top few hundred.
            candidate_k = total if filtering else min(top_k, total)

            scores, indices = self.index.search(query, candidate_k)

            results = []
            for position, score in zip(indices[0], scores[0]):
                if position < 0:
                    continue
                if min_score is not None and score < min_score:
                    break  # results are sorted by score, descending

                metadata = self.metadata[int(position)]

                if resource_id is not None and metadata["resource_id"] != resource_id:
                    continue
                if (
                    active_resource_ids is not None
                    and metadata["resource_id"] not in active_resource_ids
                ):
                    continue

                results.append(
                    {
                        "resource_id": metadata["resource_id"],
                        "chunk": metadata["chunk"],
                        "score": float(score),
                    }
                )

                if len(results) >= top_k:
                    break

            return results


vector_store = FAISSStore()
