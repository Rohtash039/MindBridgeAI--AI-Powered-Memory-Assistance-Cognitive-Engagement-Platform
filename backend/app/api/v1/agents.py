"""LangGraph multi-agent invocation, trace logs, status, and evaluation routes."""

from typing import Any

from fastapi import APIRouter, Depends, Query, Request

from app.agents.evaluator import AgentEvaluatorService
from app.agents.runner import AgentRunnerService
from app.core.config import Settings, get_settings
from app.database.indexes import get_atlas_vector_index_definition
from app.schemas.agent import AgentChatRequest, AgentChatResponse, AgentEvaluationReport
from app.security.dependencies import AuthenticatedUser, get_current_user, get_db

router = APIRouter(prefix="/agents", tags=["Agentic AI"])


@router.get("/status")
async def get_agent_system_status(
    request: Request,
    settings: Settings = Depends(get_settings),
):
    vector_store = request.app.state.vector_store
    llm = request.app.state.llm_provider
    return {
        "orchestration": "MindBridge AI LangGraph Supervisor Multi-Agent StateGraph",
        "agents": [
            {"id": "supervisor", "role": "Intent classification & conditional routing"},
            {"id": "conversation_agent", "role": "Empathetic supportive conversation"},
            {"id": "memory_rag_agent", "role": "Caregiver-verified RAG personal memory recall"},
            {"id": "game_agent", "role": "Non-clinical cognitive game recommendation"},
            {"id": "activity_agent", "role": "Non-clinical participation & engagement analysis"},
            {"id": "reminder_agent", "role": "Read-only caregiver reminder inquiry"},
            {"id": "safety_validation", "role": "Authorization, non-clinical & grounding check"},
            {"id": "error_recovery", "role": "Safe fallback recovery on tool or provider failure"},
        ],
        "llm": {
            "provider": llm.provider_name,
            "model": llm.model_name,
            "is_mock": llm.is_mock,
            "status": llm.provider_status,
        },
        "vector_store": vector_store.status(),
        "atlas_vector_index_spec": get_atlas_vector_index_definition(
            index_name=settings.mongodb_vector_index_name,
            dimensions=vector_store.embedding_provider.dimensions,
        ),
    }


@router.post("/chat", response_model=AgentChatResponse)
async def agent_chat(
    payload: AgentChatRequest,
    request: Request,
    user: AuthenticatedUser = Depends(get_current_user),
    db: Any = Depends(get_db),
):
    runner = AgentRunnerService(
        db=db,
        llm_provider=request.app.state.llm_provider,
        vector_store=request.app.state.vector_store,
    )
    return await runner.chat(user=user, payload=payload)


@router.get("/logs")
async def list_agent_logs(
    request: Request,
    patient_id: str | None = None,
    limit: int = Query(default=20, ge=1, le=50),
    user: AuthenticatedUser = Depends(get_current_user),
    db: Any = Depends(get_db),
):
    runner = AgentRunnerService(
        db=db,
        llm_provider=request.app.state.llm_provider,
        vector_store=request.app.state.vector_store,
    )
    return await runner.list_execution_logs(user=user, patient_id=patient_id, limit=limit)


@router.post("/evaluate", response_model=AgentEvaluationReport)
async def evaluate_agent_workflow(
    request: Request,
    patient_id: str | None = None,
    user: AuthenticatedUser = Depends(get_current_user),
    db: Any = Depends(get_db),
):
    evaluator = AgentEvaluatorService(
        db=db,
        llm_provider=request.app.state.llm_provider,
        vector_store=request.app.state.vector_store,
    )
    return await evaluator.run_evaluation(user=user, patient_id=patient_id)
