"""Caregiver-controlled reminder service (AI tools only have read access)."""

from typing import Any

from bson import ObjectId

from app.core.exceptions import NotFoundError
from app.models.collections import (
    REMINDERS_COLLECTION,
    is_valid_object_id,
    serialize_doc,
    utcnow,
)
from app.schemas.reminder import (
    ReminderCreateRequest,
    ReminderResponse,
    ReminderUpdateRequest,
)
from app.security.dependencies import AuthenticatedUser, resolve_authorized_patient_id


class ReminderService:
    def __init__(self, db: Any) -> None:
        self.db = db

    def _to_response(self, doc: dict[str, Any]) -> ReminderResponse:
        s = serialize_doc(doc)
        assert s is not None
        return ReminderResponse(
            id=s["id"],
            patient_id=s["patient_id"],
            title=s["title"],
            description=s.get("description", ""),
            category=s.get("category", "daily_routine"),
            scheduled_for=s["scheduled_for"],
            recurrence=s.get("recurrence", "once"),
            is_active=bool(s.get("is_active", True)),
            created_by=s.get("created_by", ""),
            created_at=s["created_at"],
            updated_at=s["updated_at"],
        )

    async def create_reminder(
        self, caregiver: AuthenticatedUser, payload: ReminderCreateRequest
    ) -> ReminderResponse:
        patient_id = await resolve_authorized_patient_id(
            caregiver, payload.patient_id, self.db
        )
        now = utcnow()
        doc = {
            "patient_id": ObjectId(patient_id),
            "title": payload.title.strip(),
            "description": payload.description.strip(),
            "category": payload.category,
            "scheduled_for": payload.scheduled_for.strip(),
            "recurrence": payload.recurrence,
            "is_active": True,
            "created_by": ObjectId(caregiver.user_id),
            "created_at": now,
            "updated_at": now,
        }
        res = await self.db[REMINDERS_COLLECTION].insert_one(doc)
        created = await self.db[REMINDERS_COLLECTION].find_one({"_id": res.inserted_id})
        return self._to_response(created)

    async def list_reminders(
        self,
        user: AuthenticatedUser,
        patient_id: str | None = None,
        active_only: bool = False,
    ) -> list[ReminderResponse]:
        resolved_id = await resolve_authorized_patient_id(user, patient_id, self.db)
        query: dict[str, Any] = {"patient_id": ObjectId(resolved_id)}
        if active_only or user.role == "patient":
            query["is_active"] = True
        docs = (
            await self.db[REMINDERS_COLLECTION]
            .find(query)
            .sort("scheduled_for", 1)
            .to_list(length=100)
        )
        return [self._to_response(d) for d in docs]

    async def update_reminder(
        self,
        caregiver: AuthenticatedUser,
        reminder_id: str,
        payload: ReminderUpdateRequest,
    ) -> ReminderResponse:
        if not is_valid_object_id(reminder_id):
            raise NotFoundError("Reminder not found.")
        doc = await self.db[REMINDERS_COLLECTION].find_one(
            {"_id": ObjectId(reminder_id)}
        )
        if not doc:
            raise NotFoundError("Reminder not found.")
        await resolve_authorized_patient_id(caregiver, str(doc["patient_id"]), self.db)

        updates: dict[str, Any] = {"updated_at": utcnow()}
        if payload.title is not None:
            updates["title"] = payload.title.strip()
        if payload.description is not None:
            updates["description"] = payload.description.strip()
        if payload.category is not None:
            updates["category"] = payload.category
        if payload.scheduled_for is not None:
            updates["scheduled_for"] = payload.scheduled_for.strip()
        if payload.recurrence is not None:
            updates["recurrence"] = payload.recurrence
        if payload.is_active is not None:
            updates["is_active"] = payload.is_active

        await self.db[REMINDERS_COLLECTION].update_one(
            {"_id": ObjectId(reminder_id)}, {"$set": updates}
        )
        updated = await self.db[REMINDERS_COLLECTION].find_one(
            {"_id": ObjectId(reminder_id)}
        )
        return self._to_response(updated)

    async def delete_reminder(
        self, caregiver: AuthenticatedUser, reminder_id: str
    ) -> None:
        if not is_valid_object_id(reminder_id):
            raise NotFoundError("Reminder not found.")
        doc = await self.db[REMINDERS_COLLECTION].find_one(
            {"_id": ObjectId(reminder_id)}
        )
        if not doc:
            raise NotFoundError("Reminder not found.")
        await resolve_authorized_patient_id(caregiver, str(doc["patient_id"]), self.db)
        await self.db[REMINDERS_COLLECTION].delete_one({"_id": ObjectId(reminder_id)})
