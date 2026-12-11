"""Abstract vector store interface supporting MongoDB Atlas and future engines (Qdrant/Chroma/Milvus)."""

from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Any


@dataclass(frozen=True)
class VectorSearchFilter:
    """Mandatory authorization and verification filter for memory retrieval."""

    patient_id: str
    status: str = "approved"
    is_verified_by_caregiver: bool = True
    language: str | None = None


@dataclass
class VectorSearchResult:
    """Single retrieved memory document with similarity score and grounding metadata."""

    memory_id: str
    patient_id: str
    title: str
    description: str
    category: str
    related_people: list[str]
    event_date: str | None
    language: str
    score: float
    status: str
    is_verified_by_caregiver: bool
    matched_chunk: str = ""
    is_synthetic_demo: bool = False
    metadata: dict[str, Any] = field(default_factory=dict)


class BaseVectorStore(ABC):
    """Extensible vector store abstraction."""

    @abstractmethod
    async def index_memory(
        self,
        memory_id: str,
        patient_id: str,
        text_for_embedding: str,
        metadata: dict[str, Any],
    ) -> dict[str, Any]:
        """Normalize, chunk, embed, and store vector metadata for an approved memory."""

    @abstractmethod
    async def remove_memory_index(self, memory_id: str, patient_id: str) -> None:
        """Invalidate or remove embedding from the vector index."""

    @abstractmethod
    async def similarity_search(
        self,
        query: str,
        search_filter: VectorSearchFilter,
        top_k: int = 4,
        similarity_threshold: float | None = None,
    ) -> tuple[list[VectorSearchResult], dict[str, Any]]:
        """Retrieve top-k verified memories matching query and strict ownership filter."""

    @abstractmethod
    def status(self) -> dict[str, Any]:
        """Return honest runtime configuration status of the vector store."""
