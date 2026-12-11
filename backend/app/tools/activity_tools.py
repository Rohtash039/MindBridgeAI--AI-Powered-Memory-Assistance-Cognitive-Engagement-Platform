"""Authorized non-clinical activity history and engagement summary tools."""

from typing import Any

from langchain_core.tools import StructuredTool
from pydantic import BaseModel, Field

from app.tools.registry import AuthorizedToolContext


class ActivityWindowInput(BaseModel):
    period_days: int = Field(default=7, ge=1, le=90)


async def get_activity_history_fn(
    ctx: AuthorizedToolContext, period_days: int = 7
) -> dict[str, Any]:
    patient_id = await ctx.assert_patient_access()
    sessions = await ctx.game_service.list_sessions(
        ctx.user, patient_id=patient_id, limit=50
    )
    return {
        "tool": "get_activity_history",
        "period_days": period_days,
        "session_count": len(sessions),
        "recent_sessions": [s.model_dump() for s in sessions[:10]],
    }


async def get_engagement_summary_fn(
    ctx: AuthorizedToolContext, period_days: int = 7
) -> dict[str, Any]:
    patient_id = await ctx.assert_patient_access()
    summary = await ctx.analytics_service.get_activity_summary(
        ctx.user, patient_id=patient_id, period_days=period_days, persist_snapshot=True
    )
    return {
        "tool": "get_engagement_summary",
        "summary": summary.model_dump(),
    }


def build_activity_tools(ctx: AuthorizedToolContext) -> list[StructuredTool]:
    async def _history(period_days: int = 7):
        return await get_activity_history_fn(ctx, period_days)

    async def _summary(period_days: int = 7):
        return await get_engagement_summary_fn(ctx, period_days)

    return [
        StructuredTool.from_function(
            coroutine=_history,
            name="get_activity_history",
            description="Retrieve non-clinical cognitive game participation history for the patient.",
            args_schema=ActivityWindowInput,
        ),
        StructuredTool.from_function(
            coroutine=_summary,
            name="get_engagement_summary",
            description="Compute non-clinical engagement summary metrics (completion rate, duration, top game).",
            args_schema=ActivityWindowInput,
        ),
    ]
