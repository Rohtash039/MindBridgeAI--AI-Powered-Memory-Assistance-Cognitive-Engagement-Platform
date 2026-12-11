"""Patient profile and caregiver-patient relationship management service."""

from typing import Any

from bson import ObjectId

from app.core.exceptions import AppError, NotFoundError
from app.models.collections import (
    CAREGIVER_PATIENT_RELATIONSHIPS_COLLECTION,
    PATIENTS_COLLECTION,
    serialize_doc,
    utcnow,
)
from app.schemas.patient import (
    PatientCreateRequest,
    PatientResponse,
    PatientUpdateRequest,
)
from app.security.dependencies import AuthenticatedUser, resolve_authorized_patient_id
from app.security.encryption import FieldEncryptor
from app.security.hashing import hash_secret


class PatientService:
    def __init__(self, db: Any, encryptor: FieldEncryptor) -> None:
        self.db = db
        self.encryptor = encryptor

    def _to_response(self, doc: dict[str, Any]) -> PatientResponse:
        s = serialize_doc(doc)
        assert s is not None
        return PatientResponse(
            id=s["id"],
            full_name=s["full_name"],
            patient_code=s["patient_code"],
            age=s["age"],
            preferred_language=s.get("preferred_language", "en"),
            region=s.get("region", "North Eastern Region (NER)"),
            interests=s.get("interests", []),
            emergency_contact_phone=self.encryptor.decrypt(
                s.get("emergency_contact_phone_enc")
            ),
            comfort_notes=self.encryptor.decrypt(s.get("comfort_notes_enc")),
            is_synthetic_demo=bool(s.get("is_synthetic_demo", False)),
            created_at=s["created_at"],
            updated_at=s["updated_at"],
        )

    async def create_patient(
        self, caregiver: AuthenticatedUser, payload: PatientCreateRequest
    ) -> PatientResponse:
        code_norm = payload.patient_code.strip().upper()
        existing = await self.db[PATIENTS_COLLECTION].find_one(
            {"patient_code": code_norm}
        )
        if existing:
            raise AppError(
                "Patient code is already in use.",
                status_code=409,
                code="PATIENT_CODE_EXISTS",
            )

        now = utcnow()
        doc = {
            "full_name": payload.full_name.strip(),
            "patient_code": code_norm,
            "pin_hash": hash_secret(payload.pin),
            "age": payload.age,
            "preferred_language": payload.preferred_language,
            "region": payload.region.strip(),
            "interests": [i.strip() for i in payload.interests if i.strip()],
            "emergency_contact_phone_enc": self.encryptor.encrypt(
                payload.emergency_contact_phone
            ),
            "comfort_notes_enc": self.encryptor.encrypt(payload.comfort_notes),
            "created_by": ObjectId(caregiver.user_id),
            "created_at": now,
            "updated_at": now,
        }
        res = await self.db[PATIENTS_COLLECTION].insert_one(doc)
        patient_oid = res.inserted_id

        await self.db[CAREGIVER_PATIENT_RELATIONSHIPS_COLLECTION].insert_one(
            {
                "caregiver_id": ObjectId(caregiver.user_id),
                "patient_id": patient_oid,
                "relationship_label": payload.relationship_label.strip(),
                "status": "active",
                "created_at": now,
            }
        )
        created = await self.db[PATIENTS_COLLECTION].find_one({"_id": patient_oid})
        return self._to_response(created)

    async def list_patients_for_user(
        self, user: AuthenticatedUser
    ) -> list[PatientResponse]:
        if user.role == "patient" and user.patient_id:
            doc = await self.db[PATIENTS_COLLECTION].find_one(
                {"_id": ObjectId(user.patient_id)}
            )
            return [self._to_response(doc)] if doc else []

        rels = (
            await self.db[CAREGIVER_PATIENT_RELATIONSHIPS_COLLECTION]
            .find({"caregiver_id": ObjectId(user.user_id), "status": "active"})
            .to_list(length=100)
        )
        patient_ids = [r["patient_id"] for r in rels]
        if not patient_ids:
            return []
        docs = (
            await self.db[PATIENTS_COLLECTION]
            .find({"_id": {"$in": patient_ids}})
            .sort("created_at", -1)
            .to_list(length=100)
        )
        return [self._to_response(d) for d in docs]

    async def get_patient(
        self, user: AuthenticatedUser, patient_id: str
    ) -> PatientResponse:
        resolved_id = await resolve_authorized_patient_id(user, patient_id, self.db)
        doc = await self.db[PATIENTS_COLLECTION].find_one({"_id": ObjectId(resolved_id)})
        if not doc:
            raise NotFoundError("Patient not found.")
        return self._to_response(doc)

    async def update_patient(
        self,
        caregiver: AuthenticatedUser,
        patient_id: str,
        payload: PatientUpdateRequest,
    ) -> PatientResponse:
        resolved_id = await resolve_authorized_patient_id(
            caregiver, patient_id, self.db
        )
        updates: dict[str, Any] = {"updated_at": utcnow()}
        if payload.full_name is not None:
            updates["full_name"] = payload.full_name.strip()
        if payload.age is not None:
            updates["age"] = payload.age
        if payload.preferred_language is not None:
            updates["preferred_language"] = payload.preferred_language
        if payload.region is not None:
            updates["region"] = payload.region.strip()
        if payload.interests is not None:
            updates["interests"] = [i.strip() for i in payload.interests if i.strip()]
        if payload.emergency_contact_phone is not None:
            updates["emergency_contact_phone_enc"] = self.encryptor.encrypt(
                payload.emergency_contact_phone
            )
        if payload.comfort_notes is not None:
            updates["comfort_notes_enc"] = self.encryptor.encrypt(
                payload.comfort_notes
            )
        if payload.new_pin is not None:
            updates["pin_hash"] = hash_secret(payload.new_pin)

        await self.db[PATIENTS_COLLECTION].update_one(
            {"_id": ObjectId(resolved_id)}, {"$set": updates}
        )
        updated = await self.db[PATIENTS_COLLECTION].find_one(
            {"_id": ObjectId(resolved_id)}
        )
        if not updated:
            raise NotFoundError("Patient not found.")
        return self._to_response(updated)
