"""FastAPI authentication, rate limiting, and caregiver-patient authorization dependencies."""

from dataclasses import dataclass
from typing import Any

from bson import ObjectId
from fastapi import Depends, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.core.config import Settings, get_settings
from app.core.exceptions import AuthenticationError, AuthorizationError, RateLimitError
from app.models.collections import (
    CAREGIVER_PATIENT_RELATIONSHIPS_COLLECTION,
    PATIENTS_COLLECTION,
    USERS_COLLECTION,
    is_valid_object_id,
)
from app.security.jwt import decode_access_token
from app.security.rate_limit import SlidingWindowRateLimiter

bearer_scheme = HTTPBearer(auto_error=False)


@dataclass(frozen=True)
class AuthenticatedUser:
    user_id: str
    role: str  # "caregiver" | "patient"
    full_name: str
    preferred_language: str
    patient_id: str | None = None
    email: str | None = None
    patient_code: str | None = None
    is_synthetic_demo: bool = False


def get_db(request: Request) -> Any:
    return request.app.state.db_manager.db


def get_rate_limiter(request: Request) -> SlidingWindowRateLimiter:
    return request.app.state.rate_limiter


async def get_current_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    settings: Settings = Depends(get_settings),
) -> AuthenticatedUser:
    if credentials is None or not credentials.credentials:
        raise AuthenticationError("Authentication credentials were not provided.")

    limiter: SlidingWindowRateLimiter = request.app.state.rate_limiter
    client_host = request.client.host if request.client else "unknown"
    if not limiter.allow(f"api:{client_host}"):
        raise RateLimitError()

    payload = decode_access_token(credentials.credentials, settings)
    user_id = str(payload["sub"])
    role = str(payload["role"])
    db = request.app.state.db_manager.db

    if not is_valid_object_id(user_id):
        raise AuthenticationError("Invalid user identifier in token.")

    if role == "caregiver":
        doc = await db[USERS_COLLECTION].find_one(
            {"_id": ObjectId(user_id), "role": "caregiver"}
        )
        if not doc:
            raise AuthenticationError("Caregiver account no longer exists.")
        if doc.get("is_active") is False:
            raise AuthenticationError("Caregiver account is inactive.")
        return AuthenticatedUser(
            user_id=str(doc["_id"]),
            role="caregiver",
            full_name=doc["full_name"],
            preferred_language=doc.get("preferred_language", "en"),
            email=doc.get("email"),
            is_synthetic_demo=bool(doc.get("is_synthetic_demo", False)),
        )

    if role == "patient":
        doc = await db[PATIENTS_COLLECTION].find_one({"_id": ObjectId(user_id)})
        if not doc:
            raise AuthenticationError("Patient account no longer exists.")
        if doc.get("is_active") is False:
            raise AuthenticationError("Patient account is inactive.")
        return AuthenticatedUser(
            user_id=str(doc["_id"]),
            role="patient",
            full_name=doc["full_name"],
            preferred_language=doc.get("preferred_language", "en"),
            patient_id=str(doc["_id"]),
            patient_code=doc.get("patient_code"),
            is_synthetic_demo=bool(doc.get("is_synthetic_demo", False)),
        )

    raise AuthenticationError("Unsupported user role.")


async def require_caregiver(
    user: AuthenticatedUser = Depends(get_current_user),
) -> AuthenticatedUser:
    if user.role != "caregiver":
        raise AuthorizationError("Only authorized caregivers can perform this action.")
    return user


async def resolve_authorized_patient_id(
    user: AuthenticatedUser,
    requested_patient_id: str | None,
    db: Any,
) -> str:
    """Resolve and verify patient ownership/relationship on the server side.

    Never trusts a client-supplied patient_id without checking authorization.
    """
    if user.role == "patient":
        if not user.patient_id:
            raise AuthorizationError("Patient context is missing.")
        if requested_patient_id and requested_patient_id != user.patient_id:
            raise AuthorizationError(
                "Patients can only access their own personal records."
            )
        return user.patient_id

    if user.role == "caregiver":
        if not requested_patient_id or not is_valid_object_id(requested_patient_id):
            raise AuthorizationError(
                "A valid authorized patient_id is required for caregiver requests."
            )
        rel = await db[CAREGIVER_PATIENT_RELATIONSHIPS_COLLECTION].find_one(
            {
                "caregiver_id": ObjectId(user.user_id),
                "patient_id": ObjectId(requested_patient_id),
                "status": "active",
            }
        )
        if not rel:
            raise AuthorizationError(
                "Caregiver does not have an active relationship with this patient."
            )
        return requested_patient_id

    raise AuthorizationError("Unauthorized role.")
