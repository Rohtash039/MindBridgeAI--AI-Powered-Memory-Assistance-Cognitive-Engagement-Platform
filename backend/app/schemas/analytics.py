"""Non-clinical caregiver activity analytics schemas."""

from pydantic import BaseModel, Field


class GameBreakdownItem(BaseModel):
    game_type: str
    sessions: int
    completed: int
    avg_duration_seconds: float


class DailyActivityPoint(BaseModel):
    date: str
    sessions: int
    minutes: float


class ActivitySummaryResponse(BaseModel):
    patient_id: str
    period_days: int
    total_sessions: int
    completed_sessions: int
    interrupted_sessions: int
    completion_rate: float
    total_duration_minutes: float
    average_duration_seconds: float
    most_played_game: str | None
    game_breakdown: list[GameBreakdownItem]
    daily_series: list[DailyActivityPoint]
    non_clinical_notice: str = Field(
        default=(
            "Participation metrics reflect cognitive game engagement only and must not "
            "be interpreted as a medical or clinical assessment."
        )
    )
