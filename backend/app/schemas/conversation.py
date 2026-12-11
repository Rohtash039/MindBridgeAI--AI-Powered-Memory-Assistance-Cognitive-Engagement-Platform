"""Conversation persistence schemas."""

from pydantic import BaseModel


class ConversationMessageSchema(BaseModel):
    role: str
    content: str
    timestamp: str
    agent_name: str | None = None
    detected_intent: str | None = None


class ConversationResponse(BaseModel):
    id: str
    patient_id: str
    title: str
    language: str
    messages: list[ConversationMessageSchema]
    created_at: str
    updated_at: str
