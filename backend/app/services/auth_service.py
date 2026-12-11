"""Authentication service for caregiver email/password and patient PIN login."""

from typing import Any

from bson import ObjectId

from app.core.config import Settings
from app.core.exceptions import AppError, AuthenticationError, RateLimitError
from app.models.collections import PATIENTS_COLLECTION, USERS_COLLECTION, utcnow
from app.security.dependencies import AuthenticatedUser
from app.schemas.auth import (
    AuthUserInfo,
    CaregiverLoginRequest,
    CaregiverRegisterRequest,
    PatientPinLoginRequest,
    TokenResponse,
)
from app.security.hashing import hash_secret, verify_secret
from app.security.jwt import create_access_token
from app.security.rate_limit import PinLockoutManager


class AuthService:
    def __init__(
        self,
        db: Any,
        settings: Settings,
        pin_lockout: PinLockoutManager,
    ) -> None:
        self.db = db
        self.settings = settings
        self.pin_lockout = pin_lockout

    async def register_caregiver(
        self, payload: CaregiverRegisterRequest
    ) -> TokenResponse:
        email_norm = payload.email.strip().lower()
        existing = await self.db[USERS_COLLECTION].find_one({"email": email_norm})
        if existing:
            raise AppError(
                "A caregiver account with this email already exists.",
                status_code=409,
                code="EMAIL_EXISTS",
            )

        now = utcnow()
        doc = {
            "full_name": payload.full_name.strip(),
            "email": email_norm,
            "password_hash": hash_secret(payload.password),
            "role": "caregiver",
            "preferred_language": payload.preferred_language,
            "is_active": True,
            "created_at": now,
            "updated_at": now,
        }
        res = await self.db[USERS_COLLECTION].insert_one(doc)
        user_id = str(res.inserted_id)
        token = create_access_token(
            subject=user_id,
            role="caregiver",
            settings=self.settings,
            extra_claims={"email": email_norm},
        )
        return TokenResponse(
            access_token=token,
            expires_in_minutes=self.settings.jwt_access_token_expire_minutes,
            user=AuthUserInfo(
                id=user_id,
                role="caregiver",
                full_name=doc["full_name"],
                email=email_norm,
                preferred_language=doc["preferred_language"],
            ),
        )

    async def login_caregiver(self, payload: CaregiverLoginRequest) -> TokenResponse:
        email_norm = payload.email.strip().lower()
        doc = await self.db[USERS_COLLECTION].find_one(
            {"email": email_norm, "role": "caregiver"}
        )
        if not doc or not verify_secret(payload.password, doc.get("password_hash", "")):
            raise AuthenticationError("Invalid caregiver email or password.")
        if doc.get("is_active") is False:
            raise AuthenticationError("This caregiver account is inactive.")

        user_id = str(doc["_id"])
        token = create_access_token(
            subject=user_id,
            role="caregiver",
            settings=self.settings,
            extra_claims={"email": email_norm},
        )
        return TokenResponse(
            access_token=token,
            expires_in_minutes=self.settings.jwt_access_token_expire_minutes,
            user=AuthUserInfo(
                id=user_id,
                role="caregiver",
                full_name=doc["full_name"],
                email=email_norm,
                preferred_language=doc.get("preferred_language", "en"),
                is_synthetic_demo=bool(doc.get("is_synthetic_demo", False)),
            ),
        )

    async def login_patient_pin(
        self, payload: PatientPinLoginRequest, client_ip: str = "unknown"
    ) -> TokenResponse:
        code_norm = payload.patient_code.strip().upper()
        lock_key = f"pin:{code_norm}:{client_ip}"
        locked, remaining_sec = self.pin_lockout.is_locked(lock_key)
        if locked:
            raise RateLimitError(
                f"Too many failed PIN attempts. Account temporarily locked for {remaining_sec}s."
            )

        doc = await self.db[PATIENTS_COLLECTION].find_one({"patient_code": code_norm})
        if not doc or not verify_secret(payload.pin, doc.get("pin_hash", "")):
            now_locked, info = self.pin_lockout.record_failure(lock_key)
            if now_locked:
                raise RateLimitError(
                    f"Too many failed PIN attempts. Locked for {info} seconds."
                )
            raise AuthenticationError("Invalid Patient ID or PIN.")
        if doc.get("is_active") is False:
            raise AuthenticationError("This patient profile is inactive.")

        self.pin_lockout.reset(lock_key)
        patient_id = str(doc["_id"])
        token = create_access_token(
            subject=patient_id,
            role="patient",
            settings=self.settings,
            extra_claims={"patient_id": patient_id, "patient_code": code_norm},
        )
        return TokenResponse(
            access_token=token,
            expires_in_minutes=self.settings.jwt_access_token_expire_minutes,
            user=AuthUserInfo(
                id=patient_id,
                role="patient",
                full_name=doc["full_name"],
                patient_code=code_norm,
                patient_id=patient_id,
                preferred_language=doc.get("preferred_language", "en"),
                is_synthetic_demo=bool(doc.get("is_synthetic_demo", False)),
            ),
        )

    async def update_preferred_language(
        self, user: AuthenticatedUser, preferred_language: str
    ) -> AuthUserInfo:
        now = utcnow()
        collection = (
            USERS_COLLECTION if user.role == "caregiver" else PATIENTS_COLLECTION
        )
        await self.db[collection].update_one(
            {"_id": ObjectId(user.user_id)},
            {"$set": {"preferred_language": preferred_language, "updated_at": now}},
        )
        return AuthUserInfo(
            id=user.user_id,
            role="caregiver" if user.role == "caregiver" else "patient",
            full_name=user.full_name,
            email=user.email,
            patient_code=user.patient_code,
            patient_id=user.patient_id,
            preferred_language=preferred_language,
            is_synthetic_demo=user.is_synthetic_demo,
        )
