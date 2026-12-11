"""Cognitive games catalog and session tracking routes."""

from typing import Any

from fastapi import APIRouter, Depends, Query

from app.schemas.game import (
    GameCatalogItem,
    GameSessionCompleteRequest,
    GameSessionResponse,
    GameSessionStartRequest,
)
from app.security.dependencies import AuthenticatedUser, get_current_user, get_db
from app.services.game_service import GameService

router = APIRouter(prefix="/games", tags=["Cognitive Games"])


@router.get("/catalog", response_model=list[GameCatalogItem])
async def get_games_catalog():
    return GameService.get_catalog()


@router.post("/sessions", response_model=GameSessionResponse, status_code=201)
async def start_game_session(
    payload: GameSessionStartRequest,
    user: AuthenticatedUser = Depends(get_current_user),
    db: Any = Depends(get_db),
):
    return await GameService(db).start_session(user, payload)


@router.post("/sessions/{session_id}/complete", response_model=GameSessionResponse)
async def complete_game_session(
    session_id: str,
    payload: GameSessionCompleteRequest,
    user: AuthenticatedUser = Depends(get_current_user),
    db: Any = Depends(get_db),
):
    return await GameService(db).complete_session(user, session_id, payload)


@router.get("/sessions", response_model=list[GameSessionResponse])
async def list_game_sessions(
    patient_id: str | None = None,
    limit: int = Query(default=30, ge=1, le=100),
    user: AuthenticatedUser = Depends(get_current_user),
    db: Any = Depends(get_db),
):
    return await GameService(db).list_sessions(user, patient_id=patient_id, limit=limit)
