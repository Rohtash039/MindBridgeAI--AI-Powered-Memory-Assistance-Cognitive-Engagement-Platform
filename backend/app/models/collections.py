"""MongoDB collection names and ObjectId helper utilities."""

from datetime import UTC, datetime
from typing import Any

from bson import ObjectId

USERS_COLLECTION = "users"
PATIENTS_COLLECTION = "patients"
CAREGIVER_PATIENT_RELATIONSHIPS_COLLECTION = "caregiver_patient_relationships"
REMINISCENCE_MEMORIES_COLLECTION = "reminiscence_memories"
CONVERSATIONS_COLLECTION = "conversations"
GAME_SESSIONS_COLLECTION = "game_sessions"
ACTIVITY_REPORTS_COLLECTION = "activity_reports"
REMINDERS_COLLECTION = "reminders"
AGENT_EXECUTION_LOGS_COLLECTION = "agent_execution_logs"

ALL_COLLECTIONS = [
    USERS_COLLECTION,
    PATIENTS_COLLECTION,
    CAREGIVER_PATIENT_RELATIONSHIPS_COLLECTION,
    REMINISCENCE_MEMORIES_COLLECTION,
    CONVERSATIONS_COLLECTION,
    GAME_SESSIONS_COLLECTION,
    ACTIVITY_REPORTS_COLLECTION,
    REMINDERS_COLLECTION,
    AGENT_EXECUTION_LOGS_COLLECTION,
]


def utcnow() -> datetime:
    return datetime.now(UTC)


def to_object_id(value: str | ObjectId) -> ObjectId:
    if isinstance(value, ObjectId):
        return value
    return ObjectId(value)


def is_valid_object_id(value: str) -> bool:
    return ObjectId.is_valid(value)


def serialize_doc(doc: dict[str, Any] | None) -> dict[str, Any] | None:
    """Convert BSON ObjectIds and datetimes into JSON-friendly values recursively."""
    if doc is None:
        return None
    out: dict[str, Any] = {}
    for key, val in doc.items():
        if key == "_id":
            out["id"] = str(val)
        elif isinstance(val, ObjectId):
            out[key] = str(val)
        elif isinstance(val, datetime):
            out[key] = val.isoformat()
        elif isinstance(val, list):
            out[key] = [
                serialize_doc(item)
                if isinstance(item, dict)
                else str(item)
                if isinstance(item, ObjectId)
                else item.isoformat()
                if isinstance(item, datetime)
                else item
                for item in val
            ]
        elif isinstance(val, dict):
            out[key] = serialize_doc(val)
        else:
            out[key] = val
    return out
