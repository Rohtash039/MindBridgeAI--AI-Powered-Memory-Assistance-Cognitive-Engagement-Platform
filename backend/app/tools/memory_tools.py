"""Authorized memory RAG tools enforcing caregiver verification and patient isolation."""

from typing import Any

from bson import ObjectId
from langchain_core.tools import StructuredTool
from pydantic import BaseModel, Field

from app.models.collections import REMINISCENCE_MEMORIES_COLLECTION, is_valid_object_id
from app.tools.registry import AuthorizedToolContext
from app.vectorstore.base import VectorSearchFilter
from app.vectorstore.rag_utils import construct_grounded_context


class SearchMemoriesInput(BaseModel):
    query: str = Field(min_length=1, max_length=300)
    top_k: int = Field(default=4, ge=1, le=8)
    language: str | None = Field(default=None)


class MemoryDetailsInput(BaseModel):
    memory_id: str = Field(min_length=12, max_length=64)


class MemorySourcesInput(BaseModel):
    memory_ids: list[str] = Field(default_factory=list, max_length=10)


async def search_verified_memories_fn(
    ctx: AuthorizedToolContext,
    query: str,
    top_k: int = 4,
    language: str | None = None,
) -> dict[str, Any]:
    patient_id = await ctx.assert_patient_access()
    search_filter = VectorSearchFilter(
        patient_id=patient_id,
        status="approved",
        is_verified_by_caregiver=True,
        language=language,
    )
    results, meta = await ctx.vector_store.similarity_search(
        query=query,
        search_filter=search_filter,
        top_k=top_k,
    )
    context_text, sources = construct_grounded_context(results)
    return {
        "tool": "search_verified_memories",
        "memories": [
            {
                "memory_id": r.memory_id,
                "title": r.title,
                "description": r.description,
                "matched_chunk": r.matched_chunk,
                "category": r.category,
                "related_people": r.related_people,
                "event_date": r.event_date,
                "language": r.language,
                "score": r.score,
                "is_synthetic_demo": r.is_synthetic_demo,
            }
            for r in results
        ],
        "grounded_context": context_text,
        "sources": sources,
        "retrieval_metadata": meta,
    }


async def retrieve_memory_details_fn(
    ctx: AuthorizedToolContext, memory_id: str
) -> dict[str, Any]:
    patient_id = await ctx.assert_patient_access()
    if not is_valid_object_id(memory_id):
        return {"tool": "retrieve_memory_details", "found": False, "reason": "Invalid ID"}
    doc = await ctx.db[REMINISCENCE_MEMORIES_COLLECTION].find_one(
        {
            "_id": ObjectId(memory_id),
            "patient_id": ObjectId(patient_id),
            "status": "approved",
            "is_verified_by_caregiver": True,
        }
    )
    if not doc:
        return {
            "tool": "retrieve_memory_details",
            "found": False,
            "reason": "No caregiver-verified memory found for this patient.",
        }
    return {
        "tool": "retrieve_memory_details",
        "found": True,
        "memory": {
            "memory_id": str(doc["_id"]),
            "title": doc.get("title", ""),
            "description": doc.get("description", ""),
            "category": doc.get("category", "family"),
            "related_people": doc.get("related_people", []),
            "event_date": doc.get("event_date"),
            "language": doc.get("language", "en"),
            "is_synthetic_demo": bool(doc.get("is_synthetic_demo", False)),
        },
    }


async def get_memory_sources_fn(
    ctx: AuthorizedToolContext, memory_ids: list[str]
) -> dict[str, Any]:
    patient_id = await ctx.assert_patient_access()
    valid_oids = [ObjectId(mid) for mid in memory_ids if is_valid_object_id(mid)]
    if not valid_oids:
        return {"tool": "get_memory_sources", "sources": []}
    docs = (
        await ctx.db[REMINISCENCE_MEMORIES_COLLECTION]
        .find(
            {
                "_id": {"$in": valid_oids},
                "patient_id": ObjectId(patient_id),
                "status": "approved",
                "is_verified_by_caregiver": True,
            }
        )
        .to_list(length=10)
    )
    return {
        "tool": "get_memory_sources",
        "sources": [
            {
                "memory_id": str(d["_id"]),
                "title": d.get("title", ""),
                "category": d.get("category", "family"),
                "event_date": d.get("event_date"),
                "is_synthetic_demo": bool(d.get("is_synthetic_demo", False)),
            }
            for d in docs
        ],
    }


def build_memory_tools(ctx: AuthorizedToolContext) -> list[StructuredTool]:
    async def _search(query: str, top_k: int = 4, language: str | None = None):
        return await search_verified_memories_fn(ctx, query, top_k, language)

    async def _details(memory_id: str):
        return await retrieve_memory_details_fn(ctx, memory_id)

    async def _sources(memory_ids: list[str]):
        return await get_memory_sources_fn(ctx, memory_ids)

    return [
        StructuredTool.from_function(
            coroutine=_search,
            name="search_verified_memories",
            description="Search caregiver-approved and verified memories for the authorized patient.",
            args_schema=SearchMemoriesInput,
        ),
        StructuredTool.from_function(
            coroutine=_details,
            name="retrieve_memory_details",
            description="Retrieve full verified details of one authorized memory by memory_id.",
            args_schema=MemoryDetailsInput,
        ),
        StructuredTool.from_function(
            coroutine=_sources,
            name="get_memory_sources",
            description="Fetch source metadata for verified memories cited in a response.",
            args_schema=MemorySourcesInput,
        ),
    ]
