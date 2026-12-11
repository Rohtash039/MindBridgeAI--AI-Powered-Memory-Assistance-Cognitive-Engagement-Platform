"""Reminiscence memory and caregiver approval workflow schemas."""

from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.common import SupportedLanguageCode


class MemoryCreateRequest(BaseModel):
    patient_id: str
    title: str = Field(min_length=2, max_length=160)
    description: str = Field(min_length=5, max_length=3000)
    category: str = Field(default="family", max_length=80)
    related_people: list[str] = Field(default_factory=list, max_length=20)
    event_date: str | None = Field(default=None, max_length=80)
    language: SupportedLanguageCode = "en"


class MemoryUpdateRequest(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=160)
    description: str | None = Field(default=None, min_length=5, max_length=3000)
    category: str | None = Field(default=None, max_length=80)
    related_people: list[str] | None = None
    event_date: str | None = Field(default=None, max_length=80)
    language: SupportedLanguageCode | None = None


class MemoryApprovalRequest(BaseModel):
    decision: Literal["approved", "rejected"]
    review_note: str | None = Field(default=None, max_length=400)


class MemoryAuditEntry(BaseModel):
    action: str
    actor_id: str
    timestamp: str
    note: str | None = None


class MemoryResponse(BaseModel):
    id: str
    patient_id: str
    title: str
    description: str
    category: str
    related_people: list[str]
    event_date: str | None
    language: str
    status: Literal["pending", "approved", "rejected"]
    is_verified_by_caregiver: bool
    created_by: str
    created_at: str
    updated_at: str
    embedding_indexed: bool
    indexing_status: Literal["not_indexed", "indexed", "indexing_failed"] = "not_indexed"
    indexing_error: str | None = None
    chunk_count: int = 0
    is_synthetic_demo: bool = False
    audit_log: list[MemoryAuditEntry] = Field(default_factory=list)
