"""Cognitive games catalog and session persistence service."""

from typing import Any

from bson import ObjectId

from app.core.exceptions import AppError, NotFoundError
from app.models.collections import (
    GAME_SESSIONS_COLLECTION,
    is_valid_object_id,
    serialize_doc,
    utcnow,
)
from app.schemas.game import (
    GameCatalogItem,
    GameSessionCompleteRequest,
    GameSessionResponse,
    GameSessionStartRequest,
)
from app.security.dependencies import AuthenticatedUser, resolve_authorized_patient_id

GAME_CATALOG: list[GameCatalogItem] = [
    GameCatalogItem(
        game_type="memory_match",
        title="Memory Match",
        description="Flip calm, colorful picture cards two at a time to find matching pairs.",
        instructions="Tap two cards to turn them over. Take your time and match every pair.",
        supported_difficulties=["easy", "medium", "hard"],
    ),
    GameCatalogItem(
        game_type="picture_recall",
        title="Picture Recall",
        description="Observe a small set of familiar items, then pick the ones you saw.",
        instructions="Look closely at the pictures while the timer counts down, then select them.",
        supported_difficulties=["easy", "medium", "hard"],
    ),
    GameCatalogItem(
        game_type="number_sequence",
        title="Number Sequence",
        description="View a short sequence of numbers and tap or type them back gently.",
        instructions="Remember the numbers shown on screen, then enter them in the same order.",
        supported_difficulties=["easy", "medium", "hard"],
    ),
    GameCatalogItem(
        game_type="word_association",
        title="Word Association",
        description="Connect familiar everyday words—including warm regional themes—to related words.",
        instructions="Read the highlighted word and choose a word that fits naturally with it.",
        supported_difficulties=["easy", "medium", "hard"],
    ),
]


def _encouraging_message(status: str, correct: int, total: int) -> str:
    if status == "interrupted":
        return "Thank you for trying! You can come back and play anytime you feel comfortable."
    if status == "in_progress":
        return "Take your time—enjoy the activity at your own pace."
    if correct >= total:
        return "Wonderful effort! You completed every item with calm focus."
    return "Well done for finishing the session! Every gentle activity keeps the mind engaged."


class GameService:
    def __init__(self, db: Any) -> None:
        self.db = db

    @staticmethod
    def get_catalog() -> list[GameCatalogItem]:
        return GAME_CATALOG

    def _to_response(self, doc: dict[str, Any]) -> GameSessionResponse:
        s = serialize_doc(doc)
        assert s is not None
        return GameSessionResponse(
            id=s["id"],
            patient_id=s["patient_id"],
            game_type=s["game_type"],
            difficulty=s["difficulty"],
            status=s["status"],
            attempts=s.get("attempts", 0),
            correct_matches=s.get("correct_matches", 0),
            total_items=s.get("total_items", 1),
            duration_seconds=s.get("duration_seconds", 0),
            encouraging_feedback=s.get("encouraging_feedback", ""),
            started_at=s["started_at"],
            completed_at=s.get("completed_at"),
        )

    async def start_session(
        self, user: AuthenticatedUser, payload: GameSessionStartRequest
    ) -> GameSessionResponse:
        patient_id = await resolve_authorized_patient_id(
            user, payload.patient_id, self.db
        )
        now = utcnow()
        doc = {
            "patient_id": ObjectId(patient_id),
            "game_type": payload.game_type,
            "difficulty": payload.difficulty,
            "status": "in_progress",
            "attempts": 0,
            "correct_matches": 0,
            "total_items": 1,
            "duration_seconds": 0,
            "encouraging_feedback": _encouraging_message("in_progress", 0, 1),
            "started_at": now,
            "completed_at": None,
        }
        res = await self.db[GAME_SESSIONS_COLLECTION].insert_one(doc)
        created = await self.db[GAME_SESSIONS_COLLECTION].find_one(
            {"_id": res.inserted_id}
        )
        return self._to_response(created)

    async def complete_session(
        self,
        user: AuthenticatedUser,
        session_id: str,
        payload: GameSessionCompleteRequest,
    ) -> GameSessionResponse:
        if not is_valid_object_id(session_id):
            raise NotFoundError("Game session not found.")
        doc = await self.db[GAME_SESSIONS_COLLECTION].find_one(
            {"_id": ObjectId(session_id)}
        )
        if not doc:
            raise NotFoundError("Game session not found.")
        await resolve_authorized_patient_id(user, str(doc["patient_id"]), self.db)

        if doc.get("status") in {"completed", "interrupted"}:
            raise AppError(
                "Game session has already been finalized.",
                status_code=409,
                code="SESSION_ALREADY_FINALIZED",
            )

        clamped_correct = min(payload.correct_matches, payload.total_items)
        status = "interrupted" if payload.interrupted or not payload.completed else "completed"
        feedback = _encouraging_message(
            status, clamped_correct, payload.total_items
        )
        now = utcnow()
        await self.db[GAME_SESSIONS_COLLECTION].update_one(
            {"_id": ObjectId(session_id)},
            {
                "$set": {
                    "status": status,
                    "attempts": payload.attempts,
                    "correct_matches": clamped_correct,
                    "total_items": payload.total_items,
                    "duration_seconds": payload.duration_seconds,
                    "notes": payload.notes,
                    "encouraging_feedback": feedback,
                    "completed_at": now,
                }
            },
        )
        updated = await self.db[GAME_SESSIONS_COLLECTION].find_one(
            {"_id": ObjectId(session_id)}
        )
        return self._to_response(updated)

    async def list_sessions(
        self,
        user: AuthenticatedUser,
        patient_id: str | None = None,
        limit: int = 30,
    ) -> list[GameSessionResponse]:
        resolved_id = await resolve_authorized_patient_id(user, patient_id, self.db)
        docs = (
            await self.db[GAME_SESSIONS_COLLECTION]
            .find({"patient_id": ObjectId(resolved_id)})
            .sort("started_at", -1)
            .limit(limit)
            .to_list(length=limit)
        )
        return [self._to_response(d) for d in docs]
