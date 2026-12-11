"""Caregiver-controlled reminder routes (patients have read-only access)."""

from typing import Any

from fastapi import APIRouter, Depends

from app.schemas.reminder import (
    ReminderCreateRequest,
    ReminderResponse,
    ReminderUpdateRequest,
)
from app.security.dependencies import (
    AuthenticatedUser,
    get_current_user,
    get_db,
    require_caregiver,
)
from app.services.reminder_service import ReminderService

router = APIRouter(prefix="/reminders", tags=["Reminders"])


@router.post("", response_model=ReminderResponse, status_code=201)
async def create_reminder(
    payload: ReminderCreateRequest,
    caregiver: AuthenticatedUser = Depends(require_caregiver),
    db: Any = Depends(get_db),
):
    return await ReminderService(db).create_reminder(caregiver, payload)


@router.get("", response_model=list[ReminderResponse])
async def list_reminders(
    patient_id: str | None = None,
    active_only: bool = False,
    user: AuthenticatedUser = Depends(get_current_user),
    db: Any = Depends(get_db),
):
    return await ReminderService(db).list_reminders(
        user, patient_id=patient_id, active_only=active_only
    )


@router.patch("/{reminder_id}", response_model=ReminderResponse)
async def update_reminder(
    reminder_id: str,
    payload: ReminderUpdateRequest,
    caregiver: AuthenticatedUser = Depends(require_caregiver),
    db: Any = Depends(get_db),
):
    return await ReminderService(db).update_reminder(caregiver, reminder_id, payload)


@router.delete("/{reminder_id}", status_code=204)
async def delete_reminder(
    reminder_id: str,
    caregiver: AuthenticatedUser = Depends(require_caregiver),
    db: Any = Depends(get_db),
):
    await ReminderService(db).delete_reminder(caregiver, reminder_id)
