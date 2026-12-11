"""Patient profile and caregiver-patient relationship schemas."""

from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.common import SupportedLanguageCode


class PatientCreateRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    patient_code: str = Field(min_length=3, max_length=32, pattern=r"^[A-Za-z0-9_-]+$")
    pin: str = Field(min_length=4, max_length=12, pattern=r"^\d{4,12}$")
    age: int = Field(ge=50, le=120)
    preferred_language: SupportedLanguageCode = "en"
    region: str = Field(default="North Eastern Region (NER)", max_length=120)
    interests: list[str] = Field(default_factory=list, max_length=20)
    emergency_contact_phone: str | None = Field(default=None, max_length=40)
    comfort_notes: str | None = Field(default=None, max_length=500)
    relationship_label: str = Field(default="Primary Caregiver", max_length=80)


class PatientUpdateRequest(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    age: int | None = Field(default=None, ge=50, le=120)
    preferred_language: SupportedLanguageCode | None = None
    region: str | None = Field(default=None, max_length=120)
    interests: list[str] | None = None
    emergency_contact_phone: str | None = Field(default=None, max_length=40)
    comfort_notes: str | None = Field(default=None, max_length=500)
    new_pin: str | None = Field(default=None, min_length=4, max_length=12, pattern=r"^\d{4,12}$")


class PatientResponse(BaseModel):
    id: str
    full_name: str
    patient_code: str
    age: int
    preferred_language: str
    region: str
    interests: list[str]
    emergency_contact_phone: str | None = None
    comfort_notes: str | None = None
    is_synthetic_demo: bool = False
    created_at: str
    updated_at: str
