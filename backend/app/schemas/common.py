"""Shared Pydantic schemas, supported language constants, and health responses."""

from typing import Generic, Literal, TypeVar

from pydantic import BaseModel, Field

T = TypeVar("T")

SupportedLanguageCode = Literal[
    "en", "hi", "as", "bn", "mni", "brx", "kha", "grt", "lus"
]

LANGUAGE_DISPLAY_NAMES: dict[str, str] = {
    "en": "English",
    "hi": "Hindi (हिन्दी)",
    "as": "Assamese (অসমীয়া)",
    "bn": "Bengali (বাংলা)",
    "mni": "Meiteilon / Manipuri (ꯃꯩꯇꯩꯂꯣꯟ)",
    "brx": "Bodo (बड़ो)",
    "kha": "Khasi (Ka Ktien Khasi)",
    "grt": "Garo (A·chik)",
    "lus": "Mizo (Mizo ṭawng)",
}


class PaginatedResponse(BaseModel, Generic[T]):
    items: list[T]
    total: int
    page: int
    page_size: int


class HealthResponse(BaseModel):
    status: str
    app_name: str
    environment: str
    database_mode: str
    vector_store: dict
    llm_provider: dict
    disclaimer: str = Field(
        default=(
            "MindBridge AI is a non-clinical cognitive engagement and lifestyle "
            "assistance platform. It does not diagnose, treat, prevent, or clinically "
            "monitor dementia or any medical condition."
        )
    )
