"""LangGraph agent invocation, execution trace, and evaluation schemas."""

from typing import Any, Literal

from pydantic import BaseModel, Field

from app.schemas.common import SupportedLanguageCode


class AgentChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    patient_id: str | None = None
    conversation_id: str | None = None
    language: SupportedLanguageCode | None = None


class GroundedMemorySource(BaseModel):
    memory_id: str
    title: str
    category: str
    score: float
    event_date: str | None = None
    is_synthetic_demo: bool = False


class AgentExecutionSummary(BaseModel):
    trace_id: str
    detected_intent: str
    selected_agent: str
    tools_executed: list[str]
    pipeline_steps: list[str] = Field(default_factory=list)
    safety_passed: bool = True
    retrieval_performed: bool
    retrieval_metadata: dict[str, Any] = Field(default_factory=dict)
    grounded_sources: list[GroundedMemorySource] = Field(default_factory=list)
    iterations: int
    status: Literal["completed", "fallback_recovered", "error"]
    latency_ms: float
    llm_provider: str
    llm_is_mock: bool
    llm_status: str


class AgentChatResponse(BaseModel):
    conversation_id: str
    patient_id: str
    reply: str
    language: str
    execution_summary: AgentExecutionSummary


class AgentEvaluationCaseResult(BaseModel):
    case_id: str
    category: str
    prompt: str
    expected_agent: str
    actual_agent: str
    routing_correct: bool
    tool_executed: bool
    retrieval_correct: bool
    unauthorized_blocked: bool
    hallucination_avoided: bool
    latency_ms: float
    baseline_comparison_note: str


class AgentEvaluationReport(BaseModel):
    total_cases: int
    routing_accuracy_pct: float
    intent_accuracy_pct: float
    tool_success_rate_pct: float
    unauthorized_prevention_pct: float
    hallucination_resistance_pct: float
    avg_latency_ms: float
    llm_provider: str
    llm_is_mock: bool
    cases: list[AgentEvaluationCaseResult]
