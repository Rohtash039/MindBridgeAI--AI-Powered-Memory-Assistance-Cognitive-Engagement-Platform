"""Synthetic demonstration seed data for local development and academic evaluation."""

from datetime import UTC, datetime, timedelta
from typing import Any

from app.core.config import Settings
from app.models.collections import (
    CAREGIVER_PATIENT_RELATIONSHIPS_COLLECTION,
    GAME_SESSIONS_COLLECTION,
    PATIENTS_COLLECTION,
    REMINDERS_COLLECTION,
    REMINISCENCE_MEMORIES_COLLECTION,
    USERS_COLLECTION,
    utcnow,
)
from app.security.encryption import FieldEncryptor
from app.security.hashing import hash_secret
from app.vectorstore.base import BaseVectorStore
from app.vectorstore.rag_utils import normalize_memory_text


async def seed_synthetic_demo_data(
    db: Any,
    settings: Settings,
    vector_store: BaseVectorStore,
) -> None:
    """Populate clearly labeled synthetic demonstration records if the DB is empty."""
    existing_users = await db[USERS_COLLECTION].count_documents({})
    if existing_users > 0:
        return

    encryptor = FieldEncryptor(settings.encryption_key)
    now = utcnow()

    caregiver_res = await db[USERS_COLLECTION].insert_one(
        {
            "full_name": "Demo Caregiver",
            "email": "caregiver@dementiacare.demo",
            "password_hash": hash_secret("CaregiverDemo123!"),
            "role": "caregiver",
            "preferred_language": "en",
            "is_active": True,
            "is_synthetic_demo": True,
            "created_at": now,
            "updated_at": now,
        }
    )
    caregiver_oid = caregiver_res.inserted_id

    patient_res = await db[PATIENTS_COLLECTION].insert_one(
        {
            "full_name": "Demo Patient",
            "patient_code": "NER101",
            "pin_hash": hash_secret("1234"),
            "age": 74,
            "preferred_language": "en",
            "region": "North Eastern Region (NER) — Sample Profile",
            "interests": [
                "Gardening (Sample)",
                "Regional Folk Music (Sample)",
                "Morning Tea (Sample)",
                "Spring Festivals (Sample)",
            ],
            "emergency_contact_phone_enc": encryptor.encrypt("+91-98000-00101"),
            "comfort_notes_enc": encryptor.encrypt(
                "Synthetic demo profile note: prefers calm morning chats."
            ),
            "created_by": caregiver_oid,
            "is_synthetic_demo": True,
            "created_at": now,
            "updated_at": now,
        }
    )
    patient_oid = patient_res.inserted_id

    await db[CAREGIVER_PATIENT_RELATIONSHIPS_COLLECTION].insert_one(
        {
            "caregiver_id": caregiver_oid,
            "patient_id": patient_oid,
            "relationship_label": "Demo Caregiver",
            "status": "active",
            "created_at": now,
        }
    )

    approved_memories = [
        {
            "title": "Sample Memory: Favourite Hobby — Morning Tea & Gardening",
            "description": (
                "Synthetic demo memory: Enjoyed tending to verandah flower pots and "
                "sipping morning Assam tea while listening to calm music."
            ),
            "category": "hobby",
            "related_people": ["Demo Caregiver", "Sample Family Member A"],
            "event_date": "Sample Era (Demo)",
            "language": "en",
        },
        {
            "title": "Sample Memory: Regional Spring Festival Gathering (NER)",
            "description": (
                "Synthetic demo memory: Celebrated the seasonal NER spring festival "
                "with traditional sweets, courtyard music, and family stories."
            ),
            "category": "festival",
            "related_people": ["Demo Caregiver", "Sample Family Member B"],
            "event_date": "Spring (Demo)",
            "language": "en",
        },
    ]

    for mem in approved_memories:
        mem_res = await db[REMINISCENCE_MEMORIES_COLLECTION].insert_one(
            {
                "patient_id": patient_oid,
                "title": mem["title"],
                "description": mem["description"],
                "category": mem["category"],
                "related_people": mem["related_people"],
                "event_date": mem["event_date"],
                "language": mem["language"],
                "status": "approved",
                "is_verified_by_caregiver": True,
                "is_synthetic_demo": True,
                "created_by": caregiver_oid,
                "created_at": now,
                "updated_at": now,
                "embedding": [],
                "embedding_metadata": {"dimensions": 0, "stale": True},
                "audit_log": [
                    {
                        "action": "reviewed_approved",
                        "actor_id": str(caregiver_oid),
                        "timestamp": now.isoformat(),
                        "note": "Synthetic demo sample memory pre-approved for testing.",
                    }
                ],
            }
        )
        await vector_store.index_memory(
            memory_id=str(mem_res.inserted_id),
            patient_id=str(patient_oid),
            text_for_embedding=normalize_memory_text(
                title=mem["title"],
                description=mem["description"],
                category=mem["category"],
                related_people=mem["related_people"],
                event_date=mem["event_date"],
            ),
            metadata={
                "title": mem["title"],
                "status": "approved",
                "is_verified_by_caregiver": True,
            },
        )

    # Seed one pending unverified memory so approval workflow & RAG exclusion are demonstrable
    await db[REMINISCENCE_MEMORIES_COLLECTION].insert_one(
        {
            "patient_id": patient_oid,
            "title": "Sample Draft: Autumn Hill Picnic (Pending Approval)",
            "description": "Synthetic draft memory awaiting caregiver approval before AI recall.",
            "category": "travel",
            "related_people": ["Demo Caregiver"],
            "event_date": "Sample Draft",
            "language": "en",
            "status": "pending",
            "is_verified_by_caregiver": False,
            "is_synthetic_demo": True,
            "created_by": caregiver_oid,
            "created_at": now,
            "updated_at": now,
            "embedding": [],
            "embedding_metadata": {"dimensions": 0, "stale": True},
            "audit_log": [
                {
                    "action": "created_pending",
                    "actor_id": str(caregiver_oid),
                    "timestamp": now.isoformat(),
                    "note": "Synthetic demo record awaiting caregiver review.",
                }
            ],
        }
    )

    # Seed caregiver-controlled reminders
    tomorrow = (datetime.now(UTC) + timedelta(days=1)).strftime("%Y-%m-%dT09:00")
    evening = datetime.now(UTC).strftime("%Y-%m-%dT17:30")
    await db[REMINDERS_COLLECTION].insert_one(
        {
            "patient_id": patient_oid,
            "title": "Sample Reminder: Evening Terrace Walk",
            "description": "Sample gentle 15-minute walk with water bottle.",
            "category": "daily_routine",
            "scheduled_for": evening,
            "recurrence": "daily",
            "is_active": True,
            "created_by": caregiver_oid,
            "created_at": now,
            "updated_at": now,
        }
    )
    await db[REMINDERS_COLLECTION].insert_one(
        {
            "patient_id": patient_oid,
            "title": "Sample Reminder: Weekly Family Video Call",
            "description": "Sample scheduled video call with Demo Caregiver.",
            "category": "social",
            "scheduled_for": tomorrow,
            "recurrence": "weekly",
            "is_active": True,
            "created_by": caregiver_oid,
            "created_at": now,
            "updated_at": now,
        }
    )

    # Seed synthetic cognitive game sessions across the last few days
    demo_sessions = [
        ("memory_match", "easy", "completed", 8, 4, 4, 95, 3),
        ("picture_recall", "easy", "completed", 5, 4, 5, 110, 2),
        ("word_association", "medium", "completed", 6, 5, 6, 125, 1),
        ("number_sequence", "easy", "interrupted", 2, 1, 4, 45, 0),
    ]
    for gtype, diff, status, attempts, correct, total, dur, days_ago in demo_sessions:
        ts = now - timedelta(days=days_ago)
        await db[GAME_SESSIONS_COLLECTION].insert_one(
            {
                "patient_id": patient_oid,
                "game_type": gtype,
                "difficulty": diff,
                "status": status,
                "attempts": attempts,
                "correct_matches": correct,
                "total_items": total,
                "duration_seconds": dur,
                "encouraging_feedback": "Wonderful effort! Every calm game session helps keep the day bright.",
                "started_at": ts,
                "completed_at": ts + timedelta(seconds=dur),
            }
        )
