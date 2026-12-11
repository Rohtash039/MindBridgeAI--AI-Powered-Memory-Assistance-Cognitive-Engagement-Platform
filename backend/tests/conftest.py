"""Pytest configuration and shared async test fixtures."""

import os
import sys
from pathlib import Path

import httpx
import pytest_asyncio

# Ensure backend/ is on sys.path
BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

os.environ.setdefault("ENVIRONMENT", "test")
os.environ.setdefault("MONGODB_URI", "")
os.environ.setdefault("LLM_PROVIDER", "mock")

from app.core.config import Settings  # noqa: E402
from app.main import create_app  # noqa: E402


@pytest_asyncio.fixture
async def client():
    settings = Settings(
        _env_file=None,
        ENVIRONMENT="test",
        MONGODB_URI="",
        LLM_PROVIDER="mock",
        JWT_SECRET_KEY="test-only-jwt-secret-key-at-least-32-bytes!",
        ENCRYPTION_KEY="test-only-32-byte-aes256-key-123!",
        PIN_MAX_ATTEMPTS=3,
        PIN_LOCKOUT_SECONDS=60,
    )
    app = create_app(custom_settings=settings)
    async with app.router.lifespan_context(app):
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(
            transport=transport, base_url="http://testserver"
        ) as async_client:
            yield async_client
