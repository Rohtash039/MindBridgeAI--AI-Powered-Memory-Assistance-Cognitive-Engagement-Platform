"""Versioned API v1 router aggregation."""

from fastapi import APIRouter

from app.api.v1 import (
    agents,
    analytics,
    auth,
    caregivers,
    conversations,
    games,
    memories,
    patients,
    reminders,
    voice,
)

api_v1_router = APIRouter(prefix="/api/v1")
api_v1_router.include_router(auth.router)
api_v1_router.include_router(patients.router)
api_v1_router.include_router(caregivers.router)
api_v1_router.include_router(memories.router)
api_v1_router.include_router(reminders.router)
api_v1_router.include_router(games.router)
api_v1_router.include_router(analytics.router)
api_v1_router.include_router(agents.router)
api_v1_router.include_router(conversations.router)
api_v1_router.include_router(voice.router)
