"""MongoDB collection indexes and Atlas Vector Search index definition."""

from typing import Any

from pymongo import ASCENDING, DESCENDING

from app.core.logging import get_logger
from app.models.collections import (
    ACTIVITY_REPORTS_COLLECTION,
    AGENT_EXECUTION_LOGS_COLLECTION,
    CAREGIVER_PATIENT_RELATIONSHIPS_COLLECTION,
    CONVERSATIONS_COLLECTION,
    GAME_SESSIONS_COLLECTION,
    PATIENTS_COLLECTION,
    REMINDERS_COLLECTION,
    REMINISCENCE_MEMORIES_COLLECTION,
    USERS_COLLECTION,
)

logger = get_logger(__name__)


async def ensure_indexes(db: Any) -> None:
    """Create operational indexes across all collections."""
    await db[USERS_COLLECTION].create_index([("email", ASCENDING)], unique=True)
    await db[PATIENTS_COLLECTION].create_index([("patient_code", ASCENDING)], unique=True)
    await db[CAREGIVER_PATIENT_RELATIONSHIPS_COLLECTION].create_index(
        [("caregiver_id", ASCENDING), ("patient_id", ASCENDING)], unique=True
    )
    await db[REMINISCENCE_MEMORIES_COLLECTION].create_index(
        [("patient_id", ASCENDING), ("status", ASCENDING), ("is_verified_by_caregiver", ASCENDING)]
    )
    await db[CONVERSATIONS_COLLECTION].create_index(
        [("patient_id", ASCENDING), ("updated_at", DESCENDING)]
    )
    await db[GAME_SESSIONS_COLLECTION].create_index(
        [("patient_id", ASCENDING), ("started_at", DESCENDING)]
    )
    await db[REMINDERS_COLLECTION].create_index(
        [("patient_id", ASCENDING), ("scheduled_for", ASCENDING)]
    )
    await db[ACTIVITY_REPORTS_COLLECTION].create_index(
        [("patient_id", ASCENDING), ("generated_at", DESCENDING)]
    )
    await db[AGENT_EXECUTION_LOGS_COLLECTION].create_index(
        [("patient_id", ASCENDING), ("created_at", DESCENDING)]
    )
    logger.info("Database indexes verified.")


def get_atlas_vector_index_definition(
    index_name: str = "reminiscence_memory_vector_index",
    dimensions: int = 768,
) -> dict[str, Any]:
    """Return the MongoDB Atlas Search vector index specification for documentation/setup."""
    return {
        "name": index_name,
        "type": "vectorSearch",
        "definition": {
            "fields": [
                {
                    "type": "vector",
                    "path": "embedding",
                    "numDimensions": dimensions,
                    "similarity": "cosine",
                },
                {"type": "filter", "path": "patient_id"},
                {"type": "filter", "path": "status"},
                {"type": "filter", "path": "is_verified_by_caregiver"},
                {"type": "filter", "path": "language"},
            ]
        },
    }
