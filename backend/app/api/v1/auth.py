"""Authentication API routes."""

from typing import Any

from fastapi import APIRouter, Depends, Request

from app.core.config import Settings, get_settings
from app.core.exceptions import RateLimitError
from app.schemas.auth import (
    AuthUserInfo,
    CaregiverLoginRequest,
    CaregiverRegisterRequest,
    LanguagePreferenceUpdateRequest,
    PatientPinLoginRequest,
    TokenResponse,
)
from app.security.dependencies import AuthenticatedUser, get_current_user, get_db
from app.services.auth_service import AuthService

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _enforce_auth_rate_limit(request: Request, action: str) -> str:
    client_ip = request.client.host if request.client else "unknown"
    limiter = request.app.state.rate_limiter
    if not limiter.allow(f"auth:{action}:{client_ip}"):
        raise RateLimitError()
    return client_ip


@router.post("/register-caregiver", response_model=TokenResponse, status_code=201)
async def register_caregiver(
    payload: CaregiverRegisterRequest,
    request: Request,
    db: Any = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    _enforce_auth_rate_limit(request, "register")
    service = AuthService(db, settings, request.app.state.pin_lockout)
    return await service.register_caregiver(payload)


@router.post("/login-caregiver", response_model=TokenResponse)
async def login_caregiver(
    payload: CaregiverLoginRequest,
    request: Request,
    db: Any = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    _enforce_auth_rate_limit(request, "login_caregiver")
    service = AuthService(db, settings, request.app.state.pin_lockout)
    return await service.login_caregiver(payload)


@router.post("/login-patient", response_model=TokenResponse)
async def login_patient(
    payload: PatientPinLoginRequest,
    request: Request,
    db: Any = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    client_ip = _enforce_auth_rate_limit(request, "login_patient")
    service = AuthService(db, settings, request.app.state.pin_lockout)
    return await service.login_patient_pin(payload, client_ip=client_ip)


@router.get("/me", response_model=AuthUserInfo)
async def get_me(user: AuthenticatedUser = Depends(get_current_user)):
    return AuthUserInfo(
        id=user.user_id,
        role="caregiver" if user.role == "caregiver" else "patient",
        full_name=user.full_name,
        email=user.email,
        patient_code=user.patient_code,
        patient_id=user.patient_id,
        preferred_language=user.preferred_language,
        is_synthetic_demo=user.is_synthetic_demo,
    )


@router.patch("/me/language", response_model=AuthUserInfo)
async def update_my_language(
    payload: LanguagePreferenceUpdateRequest,
    request: Request,
    user: AuthenticatedUser = Depends(get_current_user),
    db: Any = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    service = AuthService(db, settings, request.app.state.pin_lockout)
    return await service.update_preferred_language(user, payload.preferred_language)
