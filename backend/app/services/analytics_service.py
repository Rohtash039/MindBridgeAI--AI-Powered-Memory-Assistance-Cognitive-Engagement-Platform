"""Non-clinical engagement analytics service for caregivers and activity agents."""

from collections import Counter, defaultdict
from datetime import UTC, datetime, timedelta
from typing import Any

from bson import ObjectId

from app.models.collections import (
    ACTIVITY_REPORTS_COLLECTION,
    GAME_SESSIONS_COLLECTION,
    utcnow,
)
from app.schemas.analytics import (
    ActivitySummaryResponse,
    DailyActivityPoint,
    GameBreakdownItem,
)
from app.security.dependencies import AuthenticatedUser, resolve_authorized_patient_id


class AnalyticsService:
    def __init__(self, db: Any) -> None:
        self.db = db

    async def get_activity_summary(
        self,
        user: AuthenticatedUser,
        patient_id: str | None = None,
        period_days: int = 7,
        persist_snapshot: bool = False,
    ) -> ActivitySummaryResponse:
        resolved_id = await resolve_authorized_patient_id(user, patient_id, self.db)
        since = datetime.now(UTC) - timedelta(days=period_days)

        docs = (
            await self.db[GAME_SESSIONS_COLLECTION]
            .find({"patient_id": ObjectId(resolved_id)})
            .sort("started_at", -1)
            .to_list(length=500)
        )

        filtered: list[dict[str, Any]] = []
        for doc in docs:
            started = doc.get("started_at")
            if isinstance(started, str):
                try:
                    started = datetime.fromisoformat(started.replace("Z", "+00:00"))
                except ValueError:
                    continue
            if isinstance(started, datetime):
                dt = started if started.tzinfo else started.replace(tzinfo=UTC)
                if dt >= since:
                    filtered.append(doc)

        total_sessions = len(filtered)
        completed_sessions = sum(1 for d in filtered if d.get("status") == "completed")
        interrupted_sessions = sum(
            1 for d in filtered if d.get("status") == "interrupted"
        )
        completion_rate = (
            round((completed_sessions / total_sessions) * 100.0, 1)
            if total_sessions > 0
            else 0.0
        )
        total_seconds = sum(int(d.get("duration_seconds", 0)) for d in filtered)
        total_minutes = round(total_seconds / 60.0, 1)
        avg_seconds = (
            round(total_seconds / total_sessions, 1) if total_sessions > 0 else 0.0
        )

        game_counts: Counter[str] = Counter()
        game_completed: Counter[str] = Counter()
        game_durations: defaultdict[str, list[int]] = defaultdict(list)
        daily_sessions: Counter[str] = Counter()
        daily_seconds: Counter[str] = Counter()

        for d in filtered:
            gtype = str(d.get("game_type", "unknown"))
            dur = int(d.get("duration_seconds", 0))
            game_counts[gtype] += 1
            if d.get("status") == "completed":
                game_completed[gtype] += 1
            game_durations[gtype].append(dur)

            started = d.get("started_at")
            if isinstance(started, datetime):
                day_key = started.strftime("%Y-%m-%d")
            else:
                day_key = str(started)[:10]
            daily_sessions[day_key] += 1
            daily_seconds[day_key] += dur

        most_played = game_counts.most_common(1)[0][0] if game_counts else None

        breakdown = [
            GameBreakdownItem(
                game_type=gtype,
                sessions=count,
                completed=game_completed[gtype],
                avg_duration_seconds=round(
                    sum(game_durations[gtype]) / max(1, len(game_durations[gtype])), 1
                ),
            )
            for gtype, count in game_counts.items()
        ]

        daily_series = [
            DailyActivityPoint(
                date=day,
                sessions=daily_sessions[day],
                minutes=round(daily_seconds[day] / 60.0, 1),
            )
            for day in sorted(daily_sessions.keys())
        ]

        summary = ActivitySummaryResponse(
            patient_id=resolved_id,
            period_days=period_days,
            total_sessions=total_sessions,
            completed_sessions=completed_sessions,
            interrupted_sessions=interrupted_sessions,
            completion_rate=completion_rate,
            total_duration_minutes=total_minutes,
            average_duration_seconds=avg_seconds,
            most_played_game=most_played,
            game_breakdown=breakdown,
            daily_series=daily_series,
        )

        if persist_snapshot:
            await self.db[ACTIVITY_REPORTS_COLLECTION].insert_one(
                {
                    "patient_id": ObjectId(resolved_id),
                    "generated_by": ObjectId(user.user_id),
                    "period_days": period_days,
                    "summary": summary.model_dump(),
                    "generated_at": utcnow(),
                }
            )

        return summary
