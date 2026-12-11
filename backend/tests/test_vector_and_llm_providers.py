"""Unit tests for Gemini Embedding 001 configuration, Atlas $vectorSearch pipeline, and failure handling."""

from unittest.mock import AsyncMock, MagicMock

import pytest
from bson import ObjectId

from app.core.config import Settings
from app.vectorstore.base import BaseVectorStore, VectorSearchFilter
from app.vectorstore.embeddings import BaseEmbeddingProvider, GeminiEmbeddingProvider
from app.vectorstore.mongo_atlas import MongoAtlasVectorStore


def test_gemini_embedding_001_defaults_and_dimensions():
    settings = Settings(_env_file=None, ENVIRONMENT="test", MONGODB_URI="", GEMINI_API_KEY="")
    assert settings.app_name == "MindBridge AI"
    assert settings.gemini_model == "gemini-2.5-flash"
    assert settings.gemini_embedding_model == "models/gemini-embedding-001"
    assert settings.gemini_embedding_dimensions == 768


@pytest.mark.asyncio
async def test_gemini_embedding_provider_uses_asymmetric_task_types():
    provider = GeminiEmbeddingProvider(
        api_key="fake-test-key",
        model_name="models/gemini-embedding-001",
        output_dimensionality=768,
    )
    mock_client = MagicMock()
    mock_client.aembed_query = AsyncMock(return_value=[0.1] * 768)
    provider._client = mock_client

    doc_vec = await provider.embed_document("Morning tea garden memory", title="Tea Garden")
    assert len(doc_vec) == 768
    mock_client.aembed_query.assert_awaited_with(
        "Morning tea garden memory",
        task_type="RETRIEVAL_DOCUMENT",
        title="Tea Garden",
        output_dimensionality=768,
    )

    q_vec = await provider.embed_query("What was my hobby?")
    assert len(q_vec) == 768
    mock_client.aembed_query.assert_awaited_with(
        "What was my hobby?",
        task_type="RETRIEVAL_QUERY",
        output_dimensionality=768,
    )


@pytest.mark.asyncio
async def test_atlas_vector_search_pipeline_enforces_prefilter_and_handles_indexing_failure():
    class StubEmbedding(BaseEmbeddingProvider):
        provider_name = "stub_gemini"
        model_name = "models/gemini-embedding-001"
        dimensions = 768
        is_configured = True

        async def embed_text(self, text: str) -> list[float]:
            return [0.25] * 768

    patient_id = str(ObjectId())
    mem_id = str(ObjectId())
    captured_pipeline = []

    class FakeCollection:
        async def aggregate(self, pipeline):
            captured_pipeline.append(pipeline)

            class Cursor:
                async def to_list(self, length=None):
                    return [
                        {
                            "_id": ObjectId(mem_id),
                            "patient_id": ObjectId(patient_id),
                            "title": "Sample Tea Garden",
                            "description": "Morning tea",
                            "category": "hobby",
                            "related_people": [],
                            "event_date": "2020",
                            "language": "en",
                            "status": "approved",
                            "is_verified_by_caregiver": True,
                            "score": 0.91,
                        }
                    ]

            return Cursor()

        async def update_one(self, filt, update):
            self.last_update = (filt, update)

    fake_col = FakeCollection()
    fake_db = {"reminiscence_memories": fake_col}
    settings = Settings(
        ENVIRONMENT="test",
        MONGODB_URI="mongodb+srv://example.mongodb.net",
        LLM_PROVIDER="mock",
    )

    store: BaseVectorStore = MongoAtlasVectorStore(
        db=fake_db,
        embedding_provider=StubEmbedding(),
        settings=settings,
        is_atlas_configured=True,
    )
    results, meta = await store.similarity_search(
        query="tea garden",
        search_filter=VectorSearchFilter(patient_id=patient_id),
        top_k=3,
    )

    assert len(results) == 1
    assert meta["atlas_vector_search_active"] is True
    assert meta["mode"] == "atlas_vector_search"
    vs_stage = captured_pipeline[0][0]["$vectorSearch"]
    assert vs_stage["index"] == "reminiscence_memory_vector_index"
    assert vs_stage["filter"]["status"] == "approved"
    assert vs_stage["filter"]["is_verified_by_caregiver"] is True
    assert vs_stage["filter"]["patient_id"] == ObjectId(patient_id)

    # Simulate indexing failure
    class BrokenEmbedding(StubEmbedding):
        async def embed_document(self, text: str, title: str | None = None):
            raise RuntimeError("Embedding API timeout")

    failing_store = MongoAtlasVectorStore(
        db=fake_db,
        embedding_provider=BrokenEmbedding(),
        settings=settings,
        is_atlas_configured=True,
    )
    failed_meta = await failing_store.index_memory(
        memory_id=mem_id,
        patient_id=patient_id,
        text_for_embedding="Some memory text",
        metadata={"title": "Test"},
    )
    assert failed_meta["indexing_status"] == "indexing_failed"
    assert "RuntimeError" in failed_meta["indexing_error"]
