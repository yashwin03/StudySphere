from pathlib import Path
import json

import faiss
import numpy as np


VECTOR_DIMENSION = 384

VECTOR_STORE_DIR = Path("vector_store")
VECTOR_STORE_DIR.mkdir(
    parents=True,
    exist_ok=True,
)

INDEX_PATH = VECTOR_STORE_DIR / "resources.index"
METADATA_PATH = VECTOR_STORE_DIR / "metadata.json"


class FAISSStore:
    def __init__(self):
        self.index = self._load_index()
        self.metadata = self._load_metadata()

    def _load_index(self):
        if INDEX_PATH.exists():
            return faiss.read_index(
                str(INDEX_PATH)
            )

        return faiss.IndexFlatIP(
            VECTOR_DIMENSION
        )

    def _load_metadata(self):
        if METADATA_PATH.exists():
            with open(
                METADATA_PATH,
                "r",
                encoding="utf-8",
            ) as file:
                return json.load(file)

        return []

    def _save_metadata(self):
        with open(
            METADATA_PATH,
            "w",
            encoding="utf-8",
        ) as file:
            json.dump(
                self.metadata,
                file,
                ensure_ascii=False,
                indent=2,
            )

    def add_embeddings(
        self,
        embeddings,
        resource_id: int,
        chunks: list[str],
    ):
        if len(embeddings) == 0:
            return

        vectors = np.asarray(
            embeddings,
            dtype="float32",
        )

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

        faiss.write_index(
            self.index,
            str(INDEX_PATH),
        )

        self._save_metadata()

    def delete_resource_vectors(self, resource_id: int):
        """
        Safely remove all vector embeddings and metadata entries for a resource,
        then rebuild the FAISS IndexFlatIP to maintain 1:1 index alignment.
        """
        remaining_items = [
            item
            for item in self.metadata
            if item.get("resource_id") != resource_id
        ]

        if len(remaining_items) == len(self.metadata):
            # Resource had no vectors in the store; safe and idempotent no-op
            return

        from app.ai.embeddings.embedder import embedder

        self.index = faiss.IndexFlatIP(VECTOR_DIMENSION)
        self.metadata = []

        if remaining_items:
            chunks = [item["chunk"] for item in remaining_items]
            embeddings = embedder.encode(chunks)
            vectors = np.asarray(
                embeddings,
                dtype="float32",
            )
            self.index.add(vectors)

            for idx, item in enumerate(remaining_items):
                self.metadata.append(
                    {
                        "index": idx,
                        "resource_id": item["resource_id"],
                        "chunk": item["chunk"],
                    }
                )

        faiss.write_index(
            self.index,
            str(INDEX_PATH),
        )
        self._save_metadata()

    def sync_with_active_resources(self, active_resource_ids: set[int]):
        """
        Prune any stale vectors/metadata whose resource_id is not in active_resource_ids.
        """
        remaining_items = [
            item
            for item in self.metadata
            if item.get("resource_id") in active_resource_ids
        ]

        if len(remaining_items) == len(self.metadata):
            return

        from app.ai.embeddings.embedder import embedder

        self.index = faiss.IndexFlatIP(VECTOR_DIMENSION)
        self.metadata = []

        if remaining_items:
            chunks = [item["chunk"] for item in remaining_items]
            embeddings = embedder.encode(chunks)
            vectors = np.asarray(
                embeddings,
                dtype="float32",
            )
            self.index.add(vectors)

            for idx, item in enumerate(remaining_items):
                self.metadata.append(
                    {
                        "index": idx,
                        "resource_id": item["resource_id"],
                        "chunk": item["chunk"],
                    }
                )

        faiss.write_index(
            self.index,
            str(INDEX_PATH),
        )
        self._save_metadata()

    def search(
        self,
        embedding,
        top_k: int = 5,
        resource_id: int | None = None,
        active_resource_ids: set[int] | None = None,
    ):
        if self.index.ntotal == 0:
            return []

        query = np.asarray(
            [embedding],
            dtype="float32",
        )

        # When filtering by resource_id we search a larger candidate
        # pool to ensure we get up to top_k results after filtering.
        if resource_id is not None or active_resource_ids is not None:
            candidate_k = min(
                self.index.ntotal,
                max(top_k * 20, 100),
            )
        else:
            candidate_k = min(top_k, self.index.ntotal)

        scores, indices = self.index.search(
            query,
            candidate_k,
        )

        results = []

        for index, score in zip(
            indices[0],
            scores[0],
        ):
            if index == -1:
                continue

            metadata = next(
                (
                    item
                    for item in self.metadata
                    if item["index"] == int(index)
                ),
                None,
            )

            if metadata is None:
                continue

            # Apply resource_id filter if specified
            if resource_id is not None and metadata["resource_id"] != resource_id:
                continue

            # Apply active_resource_ids filter (retrieval-time validation)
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