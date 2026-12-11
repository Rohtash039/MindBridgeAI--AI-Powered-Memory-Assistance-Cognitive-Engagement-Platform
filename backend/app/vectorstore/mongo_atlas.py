"""MongoDB Atlas Vector Search implementation with chunking, threshold filtering, and strict isolation."""

from __future__ import annotations

import math
from typing import Any

from bson import ObjectId

from app.core.config import Settings
from app.core.logging import get_logger
from app.models.collections import REMINISCENCE_MEMORIES_COLLECTION, utcnow
from app.vectorstore.base import BaseVectorStore, VectorSearchFilter, VectorSearchResult
from app.vectorstore.embeddings import BaseEmbeddingProvider
from app.vectorstore.rag_utils import chunk_memory_text, deduplicate_results

logger = get_logger(__name__)


def cosine_similarity(a: list[float], b: list[float]) -> float:
    if not a or not b or len(a) != len(b):
        return 0.0
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    if na == 0.0 or nb == 0.0:
        return 0.0
    return max(0.0, min(1.0, dot / (na * nb)))


def _mean_pool_normalized(vectors: list[list[float]]) -> list[float]:
    if not vectors:
        return []
    dims = len(vectors[0])
    acc = [0.0] * dims
    for v in vectors:
        if len(v) == dims:
            for i, val in enumerate(v):
                acc[i] += val
    count = len(vectors)
    pooled = [x / count for x in acc]
    norm = math.sqrt(sum(x * x for x in pooled))
    return [x / norm for x in pooled] if norm > 0 else pooled


class MongoAtlasVectorStore(BaseVectorStore):
    """Vector store backed by MongoDB Atlas $vectorSearch (or explicit local fallback)."""

    def __init__(
        self,
        db: Any,
        embedding_provider: BaseEmbeddingProvider,
        settings: Settings,
        is_atlas_configured: bool,
    ) -> None:
        self.db = db
        self.embedding_provider = embedding_provider
        self.settings = settings
        self.is_atlas_configured = is_atlas_configured

    def status(self) -> dict[str, Any]:
        return {
            "backend": "MongoAtlasVectorStore",
            "atlas_vector_search_active": self.is_atlas_configured,
            "vector_index_name": self.settings.mongodb_vector_index_name,
            "mode": "atlas_vector_search"
            if self.is_atlas_configured
            else "local_dev_cosine_fallback",
            "embedding_provider": self.embedding_provider.provider_name,
            "embedding_model": self.embedding_provider.model_name,
            "embedding_dimensions": self.embedding_provider.dimensions,
            "embedding_configured": self.embedding_provider.is_configured,
        }

    async def index_memory(
        self,
        memory_id: str,
        patient_id: str,
        text_for_embedding: str,
        metadata: dict[str, Any],
    ) -> dict[str, Any]:
        title = str(metadata.get("title") or "") or None
        chunks = chunk_memory_text(text_for_embedding)
        try:
            chunk_docs: list[dict[str, Any]] = []
            vectors: list[list[float]] = []
            for ch in chunks:
                vec = await self.embedding_provider.embed_document(ch.text, title=title)
                vectors.append(vec)
                chunk_docs.append(
                    {
                        "chunk_index": ch.chunk_index,
                        "text": ch.text,
                        "embedding": vec,
                    }
                )
            primary_vector = _mean_pool_normalized(vectors)
            embedding_meta = {
                "provider": self.embedding_provider.provider_name,
                "model": self.embedding_provider.model_name,
                "dimensions": len(primary_vector),
                "chunk_count": len(chunk_docs),
                "indexed_at": utcnow(),
                "indexing_status": "indexed",
                "indexing_error": None,
                "stale": False,
            }
            await self.db[REMINISCENCE_MEMORIES_COLLECTION].update_one(
                {"_id": ObjectId(memory_id), "patient_id": ObjectId(patient_id)},
                {
                    "$set": {
                        "embedding": primary_vector,
                        "chunks": chunk_docs,
                        "embedding_metadata": embedding_meta,
                    }
                },
            )
            return embedding_meta
        except Exception as exc:
            logger.exception("Memory indexing failed for memory_id=%s", memory_id)
            failed_meta = {
                "provider": self.embedding_provider.provider_name,
                "model": self.embedding_provider.model_name,
                "dimensions": 0,
                "chunk_count": 0,
                "indexed_at": None,
                "indexing_status": "indexing_failed",
                "indexing_error": f"{type(exc).__name__}: vector indexing failed",
                "stale": True,
            }
            await self.db[REMINISCENCE_MEMORIES_COLLECTION].update_one(
                {"_id": ObjectId(memory_id), "patient_id": ObjectId(patient_id)},
                {
                    "$set": {
                        "embedding": [],
                        "chunks": [],
                        "embedding_metadata": failed_meta,
                    }
                },
            )
            return failed_meta

    async def remove_memory_index(self, memory_id: str, patient_id: str) -> None:
        await self.db[REMINISCENCE_MEMORIES_COLLECTION].update_one(
            {"_id": ObjectId(memory_id), "patient_id": ObjectId(patient_id)},
            {
                "$set": {
                    "embedding": [],
                    "chunks": [],
                    "embedding_metadata": {
                        "provider": None,
                        "model": None,
                        "dimensions": 0,
                        "chunk_count": 0,
                        "indexed_at": None,
                        "indexing_status": "not_indexed",
                        "indexing_error": None,
                        "stale": True,
                    },
                }
            },
        )

    async def similarity_search(
        self,
        query: str,
        search_filter: VectorSearchFilter,
        top_k: int = 4,
        similarity_threshold: float | None = None,
    ) -> tuple[list[VectorSearchResult], dict[str, Any]]:
        # Enforce strict security rule regardless of caller input
        enforced_status = "approved"
        enforced_verified = True
        threshold = (
            self.settings.rag_similarity_threshold
            if similarity_threshold is None
            else similarity_threshold
        )

        try:
            query_vector = await self.embedding_provider.embed_query(query)
        except Exception as exc:
            logger.exception("Embedding generation failed during memory retrieval")
            return [], {
                "retrieval_performed": False,
                "error": f"Embedding generation error: {type(exc).__name__}",
                "mode": self.status()["mode"],
                "atlas_vector_search_active": self.is_atlas_configured,
                "candidate_count": 0,
            }

        patient_oid = ObjectId(search_filter.patient_id)
        pre_filter: dict[str, Any] = {
            "patient_id": patient_oid,
            "status": enforced_status,
            "is_verified_by_caregiver": enforced_verified,
        }
        if search_filter.language:
            pre_filter["language"] = search_filter.language

        mode_used = self.status()["mode"]

        if self.is_atlas_configured:
            pipeline = [
                {
                    "$vectorSearch": {
                        "index": self.settings.mongodb_vector_index_name,
                        "path": "embedding",
                        "queryVector": query_vector,
                        "numCandidates": max(24, top_k * 8),
                        "limit": top_k * 2,
                        "filter": pre_filter,
                    }
                },
                {
                    "$project": {
                        "patient_id": 1,
                        "title": 1,
                        "description": 1,
                        "category": 1,
                        "related_people": 1,
                        "event_date": 1,
                        "language": 1,
                        "status": 1,
                        "is_verified_by_caregiver": 1,
                        "is_synthetic_demo": 1,
                        "chunks": 1,
                        "score": {"$meta": "vectorSearchScore"},
                    }
                },
            ]
            cursor = await self.db[REMINISCENCE_MEMORIES_COLLECTION].aggregate(
                pipeline
            )
            docs = await cursor.to_list(length=top_k * 2)
        else:
            candidates = (
                await self.db[REMINISCENCE_MEMORIES_COLLECTION]
                .find(pre_filter)
                .to_list(length=200)
            )
            scored_docs: list[tuple[float, dict[str, Any]]] = []
            q_words = {w for w in query.lower().split() if len(w) > 2}
            for doc in candidates:
                chunk_list = doc.get("chunks") or []
                best_sim = cosine_similarity(query_vector, doc.get("embedding") or [])
                best_chunk_text = doc.get("description", "")

                for ch in chunk_list:
                    ch_sim = cosine_similarity(query_vector, ch.get("embedding") or [])
                    if ch_sim >= best_sim:
                        best_sim = ch_sim
                        best_chunk_text = ch.get("text", best_chunk_text)

                text_words = set(
                    f"{doc.get('title', '')} {doc.get('description', '')} {' '.join(doc.get('related_people', []))}"
                    .lower()
                    .split()
                )
                lexical = (
                    len(q_words & text_words) / max(1, len(q_words)) if q_words else 0.0
                )
                combined = round(0.7 * best_sim + 0.3 * lexical, 4)
                doc_copy = dict(doc)
                doc_copy["score"] = combined
                doc_copy["matched_chunk"] = best_chunk_text
                scored_docs.append((combined, doc_copy))
            scored_docs.sort(key=lambda item: item[0], reverse=True)
            docs = [item[1] for item in scored_docs[: top_k * 2]]

        raw_results: list[VectorSearchResult] = []
        # Defense-in-depth post-filter & similarity threshold enforcement
        for doc in docs:
            if (
                str(doc.get("patient_id")) != str(search_filter.patient_id)
                or doc.get("status") != "approved"
                or doc.get("is_verified_by_caregiver") is not True
                or (
                    search_filter.language
                    and doc.get("language", "en") != search_filter.language
                )
            ):
                continue
            score = float(doc.get("score", 0.0))
            if score < threshold:
                continue
            raw_results.append(
                VectorSearchResult(
                    memory_id=str(doc["_id"]),
                    patient_id=str(doc["patient_id"]),
                    title=doc.get("title", ""),
                    description=doc.get("description", ""),
                    category=doc.get("category", "general"),
                    related_people=doc.get("related_people", []),
                    event_date=doc.get("event_date"),
                    language=doc.get("language", "en"),
                    score=round(score, 4),
                    status=doc["status"],
                    is_verified_by_caregiver=doc["is_verified_by_caregiver"],
                    matched_chunk=str(doc.get("matched_chunk") or doc.get("description", "")),
                    is_synthetic_demo=bool(doc.get("is_synthetic_demo", False)),
                )
            )

        results = deduplicate_results(raw_results)[:top_k]

        # Non-sensitive retrieval logging (no memory body/title exposed)
        logger.info(
            "RAG retrieval completed | mode=%s | atlas_active=%s | candidates=%d | returned=%d",
            mode_used,
            self.is_atlas_configured,
            len(docs),
            len(results),
        )

        meta = {
            "retrieval_performed": True,
            "mode": mode_used,
            "atlas_vector_search_active": self.is_atlas_configured,
            "embedding_provider": self.embedding_provider.provider_name,
            "embedding_model": self.embedding_provider.model_name,
            "embedding_dimensions": self.embedding_provider.dimensions,
            "similarity_threshold": threshold,
            "results_returned": len(results),
            "top_score": results[0].score if results else 0.0,
            "filters_enforced": {
                "patient_id": search_filter.patient_id,
                "status": "approved",
                "is_verified_by_caregiver": True,
            },
        }
        return results, meta
