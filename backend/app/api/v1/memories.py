"""Memory creation, approval workflow, editing, and listing routes."""

from typing import Any

from fastapi import APIRouter, Depends, Query, Request

from app.schemas.common import PaginatedResponse
from app.schemas.memory import (
    MemoryApprovalRequest,
    MemoryCreateRequest,
    MemoryResponse,
    MemoryUpdateRequest,
)
from app.security.dependencies import (
    AuthenticatedUser,
    get_current_user,
    get_db,
    require_caregiver,
)
from app.services.memory_service import MemoryService

router = APIRouter(prefix="/memories", tags=["Memories"])


@router.post("", response_model=MemoryResponse, status_code=201)
async def create_memory(
    payload: MemoryCreateRequest,
    request: Request,
    user: AuthenticatedUser = Depends(get_current_user),
    db: Any = Depends(get_db),
):
    service = MemoryService(db, request.app.state.vector_store)
    return await service.create_memory(user, payload)


@router.get("", response_model=PaginatedResponse[MemoryResponse])
async def list_memories(
    request: Request,
    patient_id: str | None = None,
    status: str | None = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    user: AuthenticatedUser = Depends(get_current_user),
    db: Any = Depends(get_db),
):
    service = MemoryService(db, request.app.state.vector_store)
    items, total = await service.list_memories(
        user,
        patient_id=patient_id,
        status_filter=status,
        page=page,
        page_size=page_size,
    )
    return PaginatedResponse(items=items, total=total, page=page, page_size=page_size)


@router.post("/{memory_id}/review", response_model=MemoryResponse)
async def review_memory(
    memory_id: str,
    payload: MemoryApprovalRequest,
    request: Request,
    caregiver: AuthenticatedUser = Depends(require_caregiver),
    db: Any = Depends(get_db),
):
    service = MemoryService(db, request.app.state.vector_store)
    return await service.approve_or_reject_memory(caregiver, memory_id, payload)


@router.patch("/{memory_id}", response_model=MemoryResponse)
async def update_memory(
    memory_id: str,
    payload: MemoryUpdateRequest,
    request: Request,
    caregiver: AuthenticatedUser = Depends(require_caregiver),
    db: Any = Depends(get_db),
):
    service = MemoryService(db, request.app.state.vector_store)
    return await service.update_memory(caregiver, memory_id, payload)


@router.delete("/{memory_id}", status_code=204)
async def delete_memory(
    memory_id: str,
    request: Request,
    caregiver: AuthenticatedUser = Depends(require_caregiver),
    db: Any = Depends(get_db),
):
    service = MemoryService(db, request.app.state.vector_store)
    await service.delete_memory(caregiver, memory_id)
