"""Authorized execution context passed to every agent tool."""

from dataclasses import dataclass
from typing import Any

from app.core.exceptions import AuthorizationError
from app.security.dependencies import AuthenticatedUser, resolve_authorized_patient_id
from app.services.analytics_service import AnalyticsService
from app.services.game_service import GameService
from app.services.reminder_service import ReminderService
from app.vectorstore.base import BaseVectorStore


@dataclass
class AuthorizedToolContext:
    """Server-verified authorization context for AI agent tool calls."""

    db: Any
    user: AuthenticatedUser
    patient_id: str
    vector_store: BaseVectorStore
    game_service: GameService
    analytics_service: AnalyticsService
    reminder_service: ReminderService

    async def assert_patient_access(self, target_patient_id: str | None = None) -> str:
        requested = target_patient_id or self.patient_id
        resolved = await resolve_authorized_patient_id(self.user, requested, self.db)
        if resolved != self.patient_id:
            raise AuthorizationError("Cross-patient tool access is prohibited.")
        return resolved
