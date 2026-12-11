"""Persistent conversation history service."""

from typing import Any

from bson import ObjectId

from app.core.exceptions import NotFoundError
from app.models.collections import (
    CONVERSATIONS_COLLECTION,
    is_valid_object_id,
    serialize_doc,
    utcnow,
)
from app.schemas.conversation import ConversationMessageSchema, ConversationResponse
from app.security.dependencies import AuthenticatedUser, resolve_authorized_patient_id


class ConversationService:
    def __init__(self, db: Any) -> None:
        self.db = db

    def _to_response(self, doc: dict[str, Any]) -> ConversationResponse:
        s = serialize_doc(doc)
        assert s is not None
        messages = [
            ConversationMessageSchema(
                role=m.get("role", "user"),
                content=m.get("content", ""),
                timestamp=str(m.get("timestamp", "")),
                agent_name=m.get("agent_name"),
                detected_intent=m.get("detected_intent"),
            )
            for m in s.get("messages", [])
        ]
        return ConversationResponse(
            id=s["id"],
            patient_id=s["patient_id"],
            title=s.get("title", "Companion Chat"),
            language=s.get("language", "en"),
            messages=messages,
            created_at=s["created_at"],
            updated_at=s["updated_at"],
        )

    async def get_or_create_conversation(
        self,
        user: AuthenticatedUser,
        patient_id: str,
        conversation_id: str | None,
        language: str,
        initial_title: str,
    ) -> dict[str, Any]:
        if conversation_id:
            if not is_valid_object_id(conversation_id):
                raise NotFoundError("Conversation not found for this patient.")
            doc = await self.db[CONVERSATIONS_COLLECTION].find_one(
                {
                    "_id": ObjectId(conversation_id),
                    "patient_id": ObjectId(patient_id),
                }
            )
            if not doc:
                raise NotFoundError("Conversation not found for this patient.")
            return doc

        now = utcnow()
        new_doc = {
            "patient_id": ObjectId(patient_id),
            "actor_id": ObjectId(user.user_id),
            "title": initial_title[:60],
            "language": language,
            "messages": [],
            "created_at": now,
            "updated_at": now,
        }
        res = await self.db[CONVERSATIONS_COLLECTION].insert_one(new_doc)
        created = await self.db[CONVERSATIONS_COLLECTION].find_one(
            {"_id": res.inserted_id}
        )
        return created

    async def append_turn(
        self,
        conversation_id: str,
        user_message: str,
        assistant_message: str,
        agent_name: str,
        detected_intent: str,
    ) -> None:
        now = utcnow()
        user_entry = {
            "role": "user",
            "content": user_message,
            "timestamp": now.isoformat(),
        }
        assistant_entry = {
            "role": "assistant",
            "content": assistant_message,
            "timestamp": now.isoformat(),
            "agent_name": agent_name,
            "detected_intent": detected_intent,
        }
        await self.db[CONVERSATIONS_COLLECTION].update_one(
            {"_id": ObjectId(conversation_id)},
            {
                "$push": {"messages": user_entry},
                "$set": {"updated_at": now},
            },
        )
        await self.db[CONVERSATIONS_COLLECTION].update_one(
            {"_id": ObjectId(conversation_id)},
            {
                "$push": {"messages": assistant_entry},
                "$set": {"updated_at": now},
            },
        )

    async def list_conversations(
        self,
        user: AuthenticatedUser,
        patient_id: str | None = None,
        limit: int = 20,
    ) -> list[ConversationResponse]:
        resolved_id = await resolve_authorized_patient_id(user, patient_id, self.db)
        docs = (
            await self.db[CONVERSATIONS_COLLECTION]
            .find({"patient_id": ObjectId(resolved_id)})
            .sort("updated_at", -1)
            .limit(limit)
            .to_list(length=limit)
        )
        return [self._to_response(d) for d in docs]

    async def get_conversation(
        self, user: AuthenticatedUser, conversation_id: str
    ) -> ConversationResponse:
        if not is_valid_object_id(conversation_id):
            raise NotFoundError("Conversation not found.")
        doc = await self.db[CONVERSATIONS_COLLECTION].find_one(
            {"_id": ObjectId(conversation_id)}
        )
        if not doc:
            raise NotFoundError("Conversation not found.")
        await resolve_authorized_patient_id(user, str(doc["patient_id"]), self.db)
        return self._to_response(doc)
