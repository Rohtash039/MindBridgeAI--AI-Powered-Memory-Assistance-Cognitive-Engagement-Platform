"""DementiaCareAI FastAPI application entrypoint."""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.router import api_v1_router
from app.core.config import Settings, get_settings
from app.core.exceptions import register_exception_handlers
from app.core.logging import configure_logging
from app.database.client import DatabaseManager
from app.database.indexes import ensure_indexes
from app.database.seed import seed_synthetic_demo_data
from app.schemas.common import HealthResponse
from app.security.encryption import FieldEncryptor
from app.security.rate_limit import PinLockoutManager, SlidingWindowRateLimiter
from app.services.llm_provider import build_llm_provider
from app.vectorstore.embeddings import build_embedding_provider
from app.vectorstore.mongo_atlas import MongoAtlasVectorStore


def create_app(custom_settings: Settings | None = None) -> FastAPI:
    settings = custom_settings or get_settings()
    configure_logging(settings.log_level)

    if settings.environment == "production":
        if (
            "change-me" in settings.jwt_secret_key
            or len(settings.jwt_secret_key.strip()) < 32
        ):
            raise RuntimeError(
                "Insecure JWT_SECRET_KEY configured for production environment."
            )
        if "change-me" in settings.encryption_key:
            raise RuntimeError(
                "Insecure ENCRYPTION_KEY configured for production environment."
            )

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        db_manager = DatabaseManager(settings)
        await db_manager.connect()
        await ensure_indexes(db_manager.db)

        embedding_provider = build_embedding_provider(settings)
        vector_store = MongoAtlasVectorStore(
            db=db_manager.db,
            embedding_provider=embedding_provider,
            settings=settings,
            is_atlas_configured=settings.is_mongodb_configured,
        )
        llm_provider = build_llm_provider(settings)

        app.state.settings = settings
        app.state.db_manager = db_manager
        app.state.vector_store = vector_store
        app.state.llm_provider = llm_provider
        app.state.encryptor = FieldEncryptor(settings.encryption_key)
        app.state.pin_lockout = PinLockoutManager(
            max_attempts=settings.pin_max_attempts,
            lockout_seconds=settings.pin_lockout_seconds,
        )
        app.state.rate_limiter = SlidingWindowRateLimiter(
            max_requests=settings.rate_limit_requests_per_minute,
            window_seconds=60,
        )

        if settings.environment in {"development", "local"}:
            await seed_synthetic_demo_data(db_manager.db, settings, vector_store)

        try:
            yield
        finally:
            await db_manager.close()

    app = FastAPI(
        title="MindBridge AI API",
        description=(
            "Non-clinical AI-Powered Memory Assistance and Cognitive Engagement Platform "
            "designed with North Eastern Region (NER) cultural considerations."
        ),
        version="2.0.0",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    register_exception_handlers(app)
    app.include_router(api_v1_router)

    @app.get("/health", response_model=HealthResponse, tags=["Health"])
    @app.get("/api/v1/health", response_model=HealthResponse, tags=["Health"])
    async def health_check() -> HealthResponse:
        return HealthResponse(
            status="ok",
            app_name=settings.app_name,
            environment=settings.environment,
            database_mode=app.state.db_manager.mode,
            vector_store=app.state.vector_store.status(),
            llm_provider=settings.active_llm_status,
        )

    return app


app = create_app()
