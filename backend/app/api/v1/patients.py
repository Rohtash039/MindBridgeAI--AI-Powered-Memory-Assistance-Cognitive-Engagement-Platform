"""Patient profile management API routes."""

from typing import Any

from fastapi import APIRouter, Depends, Request

from app.schemas.patient import (
    PatientCreateRequest,
    PatientResponse,
    PatientUpdateRequest,
)
from app.security.dependencies import (
    AuthenticatedUser,
    get_current_user,
    get_db,
    require_caregiver,
)
from app.services.patient_service import PatientService

router = APIRouter(prefix="/patients", tags=["Patients"])


@router.post("", response_model=PatientResponse, status_code=201)
async def create_patient(
    payload: PatientCreateRequest,
    request: Request,
    caregiver: AuthenticatedUser = Depends(require_caregiver),
    db: Any = Depends(get_db),
):
    service = PatientService(db, request.app.state.encryptor)
    return await service.create_patient(caregiver, payload)


@router.get("", response_model=list[PatientResponse])
async def list_patients(
    request: Request,
    user: AuthenticatedUser = Depends(get_current_user),
    db: Any = Depends(get_db),
):
    service = PatientService(db, request.app.state.encryptor)
    return await service.list_patients_for_user(user)


@router.get("/{patient_id}", response_model=PatientResponse)
async def get_patient(
    patient_id: str,
    request: Request,
    user: AuthenticatedUser = Depends(get_current_user),
    db: Any = Depends(get_db),
):
    service = PatientService(db, request.app.state.encryptor)
    return await service.get_patient(user, patient_id)


@router.patch("/{patient_id}", response_model=PatientResponse)
async def update_patient(
    patient_id: str,
    payload: PatientUpdateRequest,
    request: Request,
    caregiver: AuthenticatedUser = Depends(require_caregiver),
    db: Any = Depends(get_db),
):
    service = PatientService(db, request.app.state.encryptor)
    updated = await service.update_patient(caregiver, patient_id, payload)
    if payload.new_pin is not None:
        request.app.state.pin_lockout.reset_prefix(f"pin:{updated.patient_code.upper()}:")
    return updated
