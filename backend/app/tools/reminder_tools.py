"""Strictly read-only reminder tools. AI agents must NEVER mutate medication reminders."""

from typing import Any

from langchain_core.tools import StructuredTool
from pydantic import BaseModel, Field

from app.tools.registry import AuthorizedToolContext


class ReminderDetailsInput(BaseModel):
    reminder_id: str = Field(min_length=4, max_length=64)


async def get_upcoming_reminders_fn(ctx: AuthorizedToolContext) -> dict[str, Any]:
    patient_id = await ctx.assert_patient_access()
    reminders = await ctx.reminder_service.list_reminders(
        ctx.user, patient_id=patient_id, active_only=True
    )
    return {
        "tool": "get_upcoming_reminders",
        "reminders": [r.model_dump() for r in reminders],
        "read_only": True,
    }


async def get_reminder_details_fn(
    ctx: AuthorizedToolContext, reminder_id: str
) -> dict[str, Any]:
    patient_id = await ctx.assert_patient_access()
    reminders = await ctx.reminder_service.list_reminders(
        ctx.user, patient_id=patient_id, active_only=False
    )
    match = next((r for r in reminders if r.id == reminder_id), None)
    if not match:
        return {"tool": "get_reminder_details", "found": False, "read_only": True}
    return {
        "tool": "get_reminder_details",
        "found": True,
        "reminder": match.model_dump(),
        "read_only": True,
    }


def build_reminder_tools(ctx: AuthorizedToolContext) -> list[StructuredTool]:
    async def _upcoming():
        return await get_upcoming_reminders_fn(ctx)

    async def _details(reminder_id: str):
        return await get_reminder_details_fn(ctx, reminder_id)

    return [
        StructuredTool.from_function(
            coroutine=_upcoming,
            name="get_upcoming_reminders",
            description="Read active caregiver-created reminders for the patient (read-only).",
        ),
        StructuredTool.from_function(
            coroutine=_details,
            name="get_reminder_details",
            description="Read details of one caregiver-created reminder by ID (read-only).",
            args_schema=ReminderDetailsInput,
        ),
    ]
