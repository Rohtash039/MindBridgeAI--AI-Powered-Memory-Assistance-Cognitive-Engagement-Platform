"""Caregiver-controlled reminder schemas."""

from typing import Literal

from pydantic import BaseModel, Field


class ReminderCreateRequest(BaseModel):
    patient_id: str
    title: str = Field(min_length=2, max_length=140)
    description: str = Field(default="", max_length=500)
    category: Literal["daily_routine", "hydration", "social", "medication_note", "other"] = (
        "daily_routine"
    )
    scheduled_for: str = Field(description="ISO-8601 timestamp or YYYY-MM-DDTHH:MM")
    recurrence: Literal["once", "daily", "weekly"] = "once"


class ReminderUpdateRequest(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=140)
    description: str | None = Field(default=None, max_length=500)
    category: Literal["daily_routine", "hydration", "social", "medication_note", "other"] | None = (
        None
    )
    scheduled_for: str | None = None
    recurrence: Literal["once", "daily", "weekly"] | None = None
    is_active: bool | None = None


class ReminderResponse(BaseModel):
    id: str
    patient_id: str
    title: str
    description: str
    category: str
    scheduled_for: str
    recurrence: str
    is_active: bool
    created_by: str
    created_at: str
    updated_at: str
