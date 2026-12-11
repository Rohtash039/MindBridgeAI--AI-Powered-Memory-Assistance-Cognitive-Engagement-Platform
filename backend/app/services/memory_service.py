"""Reminiscence memory management and caregiver approval + RAG indexing service."""

from typing import Any

from bson import ObjectId

from app.core.exceptions import NotFoundError
from app.models.collections import (
    REMINISCENCE_MEMORIES_COLLECTION,
    is_valid_object_id,
    serialize_doc,
    utcnow,
)
from app.schemas.memory import (
    MemoryApprovalRequest,
    MemoryAuditEntry,
    MemoryCreateRequest,
    MemoryResponse,
    MemoryUpdateRequest,
)
from app.security.dependencies import AuthenticatedUser, resolve_authorized_patient_id
from app.vectorstore.base import BaseVectorStore
from app.vectorstore.rag_utils import normalize_memory_text


def _compose_memory_text(doc: dict[str, Any]) -> str:
    return normalize_memory_text(
        title=doc.get("title", ""),
        description=doc.get("description", ""),
        category=doc.get("category", ""),
        related_people=doc.get("related_people", []),
        event_date=doc.get("event_date"),
    )


class MemoryService:
    def __init__(self, db: Any, vector_store: BaseVectorStore) -> None:
        self.db = db
        self.vector_store = vector_store

    def _to_response(self, doc: dict[str, Any]) -> MemoryResponse:
        s = serialize_doc(doc)
        assert s is not None
        emb_meta = s.get("embedding_metadata") or {}
        indexed = bool(
            s.get("status") == "approved"
            and s.get("is_verified_by_caregiver") is True
            and not emb_meta.get("stale", False)
            and (emb_meta.get("dimensions", 0) > 0)
        )
        indexing_status = emb_meta.get("indexing_status") or (
            "indexed" if indexed else "not_indexed"
        )
        audit = [
            MemoryAuditEntry(
                action=entry.get("action", ""),
                actor_id=str(entry.get("actor_id", "")),
                timestamp=str(entry.get("timestamp", "")),
                note=entry.get("note"),
            )
            for entry in s.get("audit_log", [])
        ]
        return MemoryResponse(
            id=s["id"],
            patient_id=s["patient_id"],
            title=s["title"],
            description=s["description"],
            category=s.get("category", "family"),
            related_people=s.get("related_people", []),
            event_date=s.get("event_date"),
            language=s.get("language", "en"),
            status=s.get("status", "pending"),
            is_verified_by_caregiver=bool(s.get("is_verified_by_caregiver", False)),
            created_by=s.get("created_by", ""),
            created_at=s["created_at"],
            updated_at=s["updated_at"],
            embedding_indexed=indexed,
            indexing_status=indexing_status,
            indexing_error=emb_meta.get("indexing_error"),
            chunk_count=int(emb_meta.get("chunk_count", 0)),
            is_synthetic_demo=bool(s.get("is_synthetic_demo", False)),
            audit_log=audit,
        )

    async def create_memory(
        self, caregiver: AuthenticatedUser, payload: MemoryCreateRequest
    ) -> MemoryResponse:
        patient_id = await resolve_authorized_patient_id(
            caregiver, payload.patient_id, self.db
        )
        now = utcnow()
        doc = {
            "patient_id": ObjectId(patient_id),
            "title": payload.title.strip(),
            "description": payload.description.strip(),
            "category": payload.category.strip(),
            "related_people": [p.strip() for p in payload.related_people if p.strip()],
            "event_date": payload.event_date.strip() if payload.event_date else None,
            "language": payload.language,
            "status": "pending",
            "is_verified_by_caregiver": False,
            "created_by": ObjectId(caregiver.user_id),
            "created_at": now,
            "updated_at": now,
            "embedding": [],
            "chunks": [],
            "embedding_metadata": {
                "dimensions": 0,
                "chunk_count": 0,
                "indexing_status": "not_indexed",
                "indexing_error": None,
                "stale": True,
            },
            "audit_log": [
                {
                    "action": "created_pending",
                    "actor_id": caregiver.user_id,
                    "timestamp": now.isoformat(),
                    "note": "Created in pending state awaiting caregiver review.",
                }
            ],
        }
        res = await self.db[REMINISCENCE_MEMORIES_COLLECTION].insert_one(doc)
        created = await self.db[REMINISCENCE_MEMORIES_COLLECTION].find_one(
            {"_id": res.inserted_id}
        )
        return self._to_response(created)

    async def list_memories(
        self,
        user: AuthenticatedUser,
        patient_id: str | None = None,
        status_filter: str | None = None,
        page: int = 1,
        page_size: int = 20,
    ) -> tuple[list[MemoryResponse], int]:
        resolved_patient_id = await resolve_authorized_patient_id(
            user, patient_id, self.db
        )
        query: dict[str, Any] = {"patient_id": ObjectId(resolved_patient_id)}

        # Patients see caregiver-approved & verified memories by default, and may inspect
        # only their own submitted pending/rejected drafts when explicitly requested.
        if user.role == "patient":
            if status_filter in {"pending", "rejected"}:
                query["status"] = status_filter
                query["created_by"] = ObjectId(user.user_id)
            else:
                query["status"] = "approved"
                query["is_verified_by_caregiver"] = True
        elif status_filter in {"pending", "approved", "rejected"}:
            query["status"] = status_filter

        total = await self.db[REMINISCENCE_MEMORIES_COLLECTION].count_documents(query)
        skip = (max(1, page) - 1) * page_size
        docs = (
            await self.db[REMINISCENCE_MEMORIES_COLLECTION]
            .find(query)
            .sort("updated_at", -1)
            .skip(skip)
            .limit(page_size)
            .to_list(length=page_size)
        )
        return [self._to_response(d) for d in docs], total

    async def approve_or_reject_memory(
        self,
        caregiver: AuthenticatedUser,
        memory_id: str,
        payload: MemoryApprovalRequest,
    ) -> MemoryResponse:
        if not is_valid_object_id(memory_id):
            raise NotFoundError("Memory not found.")
        doc = await self.db[REMINISCENCE_MEMORIES_COLLECTION].find_one(
            {"_id": ObjectId(memory_id)}
        )
        if not doc:
            raise NotFoundError("Memory not found.")

        patient_id = str(doc["patient_id"])
        await resolve_authorized_patient_id(caregiver, patient_id, self.db)

        now = utcnow()
        approved = payload.decision == "approved"
        audit_entry = {
            "action": f"reviewed_{payload.decision}",
            "actor_id": caregiver.user_id,
            "timestamp": now.isoformat(),
            "note": payload.review_note,
        }

        await self.db[REMINISCENCE_MEMORIES_COLLECTION].update_one(
            {"_id": ObjectId(memory_id)},
            {
                "$set": {
                    "status": payload.decision,
                    "is_verified_by_caregiver": approved,
                    "updated_at": now,
                },
                "$push": {"audit_log": audit_entry},
            },
        )

        updated = await self.db[REMINISCENCE_MEMORIES_COLLECTION].find_one(
            {"_id": ObjectId(memory_id)}
        )
        if approved:
            await self.vector_store.index_memory(
                memory_id=memory_id,
                patient_id=patient_id,
                text_for_embedding=_compose_memory_text(updated),
                metadata={
                    "title": updated.get("title", ""),
                    "status": "approved",
                    "is_verified_by_caregiver": True,
                    "language": updated.get("language", "en"),
                },
            )
        else:
            await self.vector_store.remove_memory_index(
                memory_id=memory_id,
                patient_id=patient_id,
            )

        refreshed = await self.db[REMINISCENCE_MEMORIES_COLLECTION].find_one(
            {"_id": ObjectId(memory_id)}
        )
        return self._to_response(refreshed)

    async def update_memory(
        self,
        caregiver: AuthenticatedUser,
        memory_id: str,
        payload: MemoryUpdateRequest,
    ) -> MemoryResponse:
        if not is_valid_object_id(memory_id):
            raise NotFoundError("Memory not found.")
        doc = await self.db[REMINISCENCE_MEMORIES_COLLECTION].find_one(
            {"_id": ObjectId(memory_id)}
        )
        if not doc:
            raise NotFoundError("Memory not found.")

        patient_id = str(doc["patient_id"])
        await resolve_authorized_patient_id(caregiver, patient_id, self.db)

        now = utcnow()
        updates: dict[str, Any] = {"updated_at": now}
        if payload.title is not None:
            updates["title"] = payload.title.strip()
        if payload.description is not None:
            updates["description"] = payload.description.strip()
        if payload.category is not None:
            updates["category"] = payload.category.strip()
        if payload.related_people is not None:
            updates["related_people"] = [
                p.strip() for p in payload.related_people if p.strip()
            ]
        if payload.event_date is not None:
            updates["event_date"] = payload.event_date.strip()
        if payload.language is not None:
            updates["language"] = payload.language

        was_approved = (
            doc.get("status") == "approved"
            and doc.get("is_verified_by_caregiver") is True
        )
        audit_entry = {
            "action": "edited",
            "actor_id": caregiver.user_id,
            "timestamp": now.isoformat(),
            "note": "Memory updated; embedding refreshed."
            if was_approved
            else "Memory updated while unapproved.",
        }

        await self.db[REMINISCENCE_MEMORIES_COLLECTION].update_one(
            {"_id": ObjectId(memory_id)},
            {"$set": updates, "$push": {"audit_log": audit_entry}},
        )

        updated = await self.db[REMINISCENCE_MEMORIES_COLLECTION].find_one(
            {"_id": ObjectId(memory_id)}
        )
        if was_approved:
            await self.vector_store.index_memory(
                memory_id=memory_id,
                patient_id=patient_id,
                text_for_embedding=_compose_memory_text(updated),
                metadata={
                    "title": updated.get("title", ""),
                    "status": "approved",
                    "is_verified_by_caregiver": True,
                    "language": updated.get("language", "en"),
                },
            )
        else:
            await self.vector_store.remove_memory_index(
                memory_id=memory_id,
                patient_id=patient_id,
            )

        refreshed = await self.db[REMINISCENCE_MEMORIES_COLLECTION].find_one(
            {"_id": ObjectId(memory_id)}
        )
        return self._to_response(refreshed)

    async def delete_memory(
        self, caregiver: AuthenticatedUser, memory_id: str
    ) -> None:
        if not is_valid_object_id(memory_id):
            raise NotFoundError("Memory not found.")
        doc = await self.db[REMINISCENCE_MEMORIES_COLLECTION].find_one(
            {"_id": ObjectId(memory_id)}
        )
        if not doc:
            raise NotFoundError("Memory not found.")
        patient_id = str(doc["patient_id"])
        await resolve_authorized_patient_id(caregiver, patient_id, self.db)
        await self.vector_store.remove_memory_index(
            memory_id=memory_id, patient_id=patient_id
        )
        await self.db[REMINISCENCE_MEMORIES_COLLECTION].delete_one(
            {"_id": ObjectId(memory_id)}
        )
