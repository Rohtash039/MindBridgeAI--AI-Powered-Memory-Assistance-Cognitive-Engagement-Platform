"""Embedding provider abstraction for Gemini Embedding 001, OpenAI, and deterministic fallback."""

from __future__ import annotations

import hashlib
import math
import re
from abc import ABC, abstractmethod

from app.core.config import Settings
from app.core.logging import get_logger

logger = get_logger(__name__)


class BaseEmbeddingProvider(ABC):
    provider_name: str
    model_name: str
    dimensions: int
    is_configured: bool

    @abstractmethod
    async def embed_text(self, text: str) -> list[float]:
        """Generate an embedding vector for a query string."""

    async def embed_query(self, text: str) -> list[float]:
        return await self.embed_text(text)

    async def embed_document(self, text: str, title: str | None = None) -> list[float]:
        return await self.embed_text(text)


class LocalDeterministicEmbeddingProvider(BaseEmbeddingProvider):
    """Explicitly labeled local fallback embedding provider for offline dev/testing.

    Produces a normalized 128-dimensional character-trigram + token-hash embedding
    so similarity search works deterministically when external API keys are absent.
    """

    provider_name = "local_deterministic_dev"
    model_name = "hashed-ngram-128d"
    dimensions = 128
    is_configured = False

    async def embed_text(self, text: str) -> list[float]:
        vec = [0.0] * self.dimensions
        cleaned = re.sub(r"[^\w\s]", " ", text.lower())
        tokens = [t for t in cleaned.split() if t]
        features: list[str] = []
        for tok in tokens:
            features.append(f"w:{tok}")
            padded = f"^{tok}$"
            for i in range(max(0, len(padded) - 2)):
                features.append(f"g:{padded[i:i+3]}")
        if not features:
            return vec
        for feat in features:
            digest = hashlib.blake2b(feat.encode("utf-8"), digest_size=8).digest()
            idx = int.from_bytes(digest[:4], "big") % self.dimensions
            sign = 1.0 if (digest[4] % 2 == 0) else -1.0
            weight = 2.0 if feat.startswith("w:") else 0.75
            vec[idx] += sign * weight
        norm = math.sqrt(sum(v * v for v in vec))
        if norm > 0:
            vec = [v / norm for v in vec]
        return vec


class GeminiEmbeddingProvider(BaseEmbeddingProvider):
    """Google Gemini Embedding 001 provider via langchain-google-genai."""

    provider_name = "gemini"
    is_configured = True

    def __init__(
        self,
        api_key: str,
        model_name: str = "models/gemini-embedding-001",
        output_dimensionality: int = 768,
    ) -> None:
        from langchain_google_genai import GoogleGenerativeAIEmbeddings

        self.model_name = model_name
        self.dimensions = output_dimensionality
        self._client = GoogleGenerativeAIEmbeddings(
            model=model_name,
            google_api_key=api_key,
            output_dimensionality=output_dimensionality,
        )

    async def embed_text(self, text: str) -> list[float]:
        return await self.embed_query(text)

    async def embed_query(self, text: str) -> list[float]:
        return await self._client.aembed_query(
            text,
            task_type="RETRIEVAL_QUERY",
            output_dimensionality=self.dimensions,
        )

    async def embed_document(self, text: str, title: str | None = None) -> list[float]:
        return await self._client.aembed_query(
            text,
            task_type="RETRIEVAL_DOCUMENT",
            title=title,
            output_dimensionality=self.dimensions,
        )


class OpenAIEmbeddingProvider(BaseEmbeddingProvider):
    """OpenAI embedding provider via langchain-openai."""

    provider_name = "openai"
    dimensions = 1536
    is_configured = True

    def __init__(self, api_key: str, model_name: str) -> None:
        from langchain_openai import OpenAIEmbeddings

        self.model_name = model_name
        self._client = OpenAIEmbeddings(
            model=model_name,
            api_key=api_key,
        )

    async def embed_text(self, text: str) -> list[float]:
        return await self._client.aembed_query(text)


def build_embedding_provider(settings: Settings) -> BaseEmbeddingProvider:
    if settings.llm_provider == "gemini" and settings.gemini_api_key.strip():
        return GeminiEmbeddingProvider(
            api_key=settings.gemini_api_key.strip(),
            model_name=settings.gemini_embedding_model,
            output_dimensionality=settings.gemini_embedding_dimensions,
        )
    if settings.llm_provider == "openai" and settings.openai_api_key.strip():
        return OpenAIEmbeddingProvider(
            api_key=settings.openai_api_key.strip(),
            model_name=settings.openai_embedding_model,
        )
    logger.info(
        "No external embedding API key configured; using local_deterministic_dev embeddings."
    )
    return LocalDeterministicEmbeddingProvider()
