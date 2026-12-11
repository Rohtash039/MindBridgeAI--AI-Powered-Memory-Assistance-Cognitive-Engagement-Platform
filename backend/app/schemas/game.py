"""Cognitive games catalog and session tracking schemas."""

from typing import Literal

from pydantic import BaseModel, Field

GameType = Literal["memory_match", "picture_recall", "number_sequence", "word_association"]
DifficultyLevel = Literal["easy", "medium", "hard"]


class GameCatalogItem(BaseModel):
    game_type: GameType
    title: str
    description: str
    instructions: str
    supported_difficulties: list[DifficultyLevel]


class GameSessionStartRequest(BaseModel):
    patient_id: str | None = None
    game_type: GameType
    difficulty: DifficultyLevel = "easy"


class GameSessionCompleteRequest(BaseModel):
    completed: bool = True
    interrupted: bool = False
    attempts: int = Field(default=1, ge=0, le=500)
    correct_matches: int = Field(default=0, ge=0, le=500)
    total_items: int = Field(default=1, ge=1, le=500)
    duration_seconds: int = Field(default=0, ge=0, le=7200)
    notes: str | None = Field(default=None, max_length=300)


class GameSessionResponse(BaseModel):
    id: str
    patient_id: str
    game_type: GameType
    difficulty: DifficultyLevel
    status: Literal["in_progress", "completed", "interrupted"]
    attempts: int
    correct_matches: int
    total_items: int
    duration_seconds: int
    encouraging_feedback: str
    started_at: str
    completed_at: str | None = None
