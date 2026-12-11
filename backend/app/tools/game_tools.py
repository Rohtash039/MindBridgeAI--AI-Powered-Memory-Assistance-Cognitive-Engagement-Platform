"""Authorized cognitive game catalog, activity history, and recommendation tools."""

from collections import Counter
from typing import Any

from langchain_core.tools import StructuredTool
from pydantic import BaseModel, Field

from app.services.game_service import GAME_CATALOG
from app.tools.registry import AuthorizedToolContext


class GameActivityInput(BaseModel):
    limit: int = Field(default=10, ge=1, le=30)


class RecommendGameInput(BaseModel):
    preferred_difficulty: str | None = Field(default=None)


async def get_available_games_fn(ctx: AuthorizedToolContext) -> dict[str, Any]:
    await ctx.assert_patient_access()
    return {
        "tool": "get_available_games",
        "games": [g.model_dump() for g in GAME_CATALOG],
    }


async def get_recent_game_activity_fn(
    ctx: AuthorizedToolContext, limit: int = 10
) -> dict[str, Any]:
    patient_id = await ctx.assert_patient_access()
    sessions = await ctx.game_service.list_sessions(
        ctx.user, patient_id=patient_id, limit=limit
    )
    return {
        "tool": "get_recent_game_activity",
        "sessions": [s.model_dump() for s in sessions],
    }


async def recommend_cognitive_game_fn(
    ctx: AuthorizedToolContext, preferred_difficulty: str | None = None
) -> dict[str, Any]:
    patient_id = await ctx.assert_patient_access()
    sessions = await ctx.game_service.list_sessions(
        ctx.user, patient_id=patient_id, limit=15
    )

    counts = Counter(s.game_type for s in sessions)
    recent_completed = [s for s in sessions if s.status == "completed"]
    least_played = min(GAME_CATALOG, key=lambda g: counts.get(g.game_type, 0))

    suggested_diff = (
        preferred_difficulty
        if preferred_difficulty in {"easy", "medium", "hard"}
        else "easy"
    )
    if not preferred_difficulty and recent_completed:
        last_diff = recent_completed[0].difficulty
        last_ratio = recent_completed[0].correct_matches / max(
            1, recent_completed[0].total_items
        )
        if last_diff == "easy" and last_ratio >= 0.8:
            suggested_diff = "medium"
        else:
            suggested_diff = last_diff

    reason = (
        f"{least_played.title} offers calm variety compared to recent sessions "
        f"({counts.get(least_played.game_type, 0)} recent plays)."
        if sessions
        else f"{least_played.title} is a gentle, welcoming first game to enjoy."
    )

    return {
        "tool": "recommend_cognitive_game",
        "recommendation": {
            "game_type": least_played.game_type,
            "title": least_played.title,
            "suggested_difficulty": suggested_diff,
            "instructions": least_played.instructions,
            "reason": reason,
            "non_clinical_note": "Recommended purely for enjoyable cognitive engagement.",
        },
    }


def build_game_tools(ctx: AuthorizedToolContext) -> list[StructuredTool]:
    async def _available() -> dict[str, Any]:
        return await get_available_games_fn(ctx)

    async def _history(limit: int = 10) -> dict[str, Any]:
        return await get_recent_game_activity_fn(ctx, limit)

    async def _recommend(preferred_difficulty: str | None = None) -> dict[str, Any]:
        return await recommend_cognitive_game_fn(ctx, preferred_difficulty)

    return [
        StructuredTool.from_function(
            coroutine=_available,
            name="get_available_games",
            description="List all four interactive cognitive games available in MindBridge AI.",
        ),
        StructuredTool.from_function(
            coroutine=_history,
            name="get_recent_game_activity",
            description="Retrieve recent cognitive game activity for the authorized patient.",
            args_schema=GameActivityInput,
        ),
        StructuredTool.from_function(
            coroutine=_recommend,
            name="recommend_cognitive_game",
            description="Recommend a suitable non-clinical cognitive game and difficulty level.",
            args_schema=RecommendGameInput,
        ),
    ]
