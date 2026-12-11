"""Caregiver dashboard aggregation routes."""

from typing import Any

from bson import ObjectId
from fastapi import APIRouter, Depends, Request

from app.models.collections import (
    REMINDERS_COLLECTION,
    REMINISCENCE_MEMORIES_COLLECTION,
)
from app.security.dependencies import (
    AuthenticatedUser,
    get_db,
    require_caregiver,
    resolve_authorized_patient_id,
)
from app.services.analytics_service import AnalyticsService
from app.services.patient_service import PatientService

router = APIRouter(prefix="/caregivers", tags=["Caregivers"])


@router.get("/dashboard-overview")
async def caregiver_dashboard_overview(
    request: Request,
    patient_id: str | None = None,
    caregiver: AuthenticatedUser = Depends(require_caregiver),
    db: Any = Depends(get_db),
):
    patient_service = PatientService(db, request.app.state.encryptor)
    patients = await patient_service.list_patients_for_user(caregiver)
    if not patients:
        return {
            "patients": [],
            "selected_patient": None,
            "pending_memories_count": 0,
            "approved_memories_count": 0,
            "active_reminders_count": 0,
            "activity_summary": None,
        }

    target_id = patient_id or patients[0].id
    resolved_id = await resolve_authorized_patient_id(caregiver, target_id, db)
    selected = next((p for p in patients if p.id == resolved_id), patients[0])

    pending_count = await db[REMINISCENCE_MEMORIES_COLLECTION].count_documents(
        {"patient_id": ObjectId(resolved_id), "status": "pending"}
    )
    approved_count = await db[REMINISCENCE_MEMORIES_COLLECTION].count_documents(
        {
            "patient_id": ObjectId(resolved_id),
            "status": "approved",
            "is_verified_by_caregiver": True,
        }
    )
    reminders_count = await db[REMINDERS_COLLECTION].count_documents(
        {"patient_id": ObjectId(resolved_id), "is_active": True}
    )

    analytics = AnalyticsService(db)
    summary = await analytics.get_activity_summary(
        caregiver, patient_id=resolved_id, period_days=7
    )

    return {
        "patients": patients,
        "selected_patient": selected,
        "pending_memories_count": pending_count,
        "approved_memories_count": approved_count,
        "active_reminders_count": reminders_count,
        "activity_summary": summary,
    }
