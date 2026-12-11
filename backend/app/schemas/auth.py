"""Authentication and registration Pydantic schemas."""

from typing import Literal

from pydantic import BaseModel, EmailStr, Field

from app.schemas.common import SupportedLanguageCode


class CaregiverRegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    preferred_language: SupportedLanguageCode = "en"


class LanguagePreferenceUpdateRequest(BaseModel):
    preferred_language: SupportedLanguageCode


class CaregiverLoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class PatientPinLoginRequest(BaseModel):
    patient_code: str = Field(min_length=3, max_length=32)
    pin: str = Field(min_length=4, max_length=12, pattern=r"^\d{4,12}$")


class AuthUserInfo(BaseModel):
    id: str
    role: Literal["caregiver", "patient"]
    full_name: str
    email: str | None = None
    patient_code: str | None = None
    patient_id: str | None = None
    preferred_language: str = "en"
    is_synthetic_demo: bool = False


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in_minutes: int
    user: AuthUserInfo
