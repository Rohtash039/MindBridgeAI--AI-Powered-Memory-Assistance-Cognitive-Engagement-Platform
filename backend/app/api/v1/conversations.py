"""Persistent conversation retrieval routes."""

from typing import Any

from fastapi import APIRouter, Depends, Query

from app.schemas.conversation import ConversationResponse
from app.security.dependencies import AuthenticatedUser, get_current_user, get_db
from app.services.conversation_service import ConversationService

router = APIRouter(prefix="/conversations", tags=["Conversations"])


@router.get("", response_model=list[ConversationResponse])
async def list_conversations(
    patient_id: str | None = None,
    limit: int = Query(default=20, ge=1, le=50),
    user: AuthenticatedUser = Depends(get_current_user),
    db: Any = Depends(get_db),
):
    return await ConversationService(db).list_conversations(
        user, patient_id=patient_id, limit=limit
    )


@router.get("/{conversation_id}", response_model=ConversationResponse)
async def get_conversation(
    conversation_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
    db: Any = Depends(get_db),
):
    return await ConversationService(db).get_conversation(user, conversation_id)
