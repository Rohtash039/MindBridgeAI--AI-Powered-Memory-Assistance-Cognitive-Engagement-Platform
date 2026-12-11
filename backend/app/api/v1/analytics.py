"""Non-clinical engagement analytics routes."""

from typing import Any

from fastapi import APIRouter, Depends, Query

from app.schemas.analytics import ActivitySummaryResponse
from app.security.dependencies import AuthenticatedUser, get_current_user, get_db
from app.services.analytics_service import AnalyticsService

router = APIRouter(prefix="/analytics", tags=["Analytics"])


@router.get("/summary", response_model=ActivitySummaryResponse)
async def get_activity_summary(
    patient_id: str | None = None,
    period_days: int = Query(default=7, ge=1, le=90),
    persist_snapshot: bool = False,
    user: AuthenticatedUser = Depends(get_current_user),
    db: Any = Depends(get_db),
):
    return await AnalyticsService(db).get_activity_summary(
        user,
        patient_id=patient_id,
        period_days=period_days,
        persist_snapshot=persist_snapshot,
    )
