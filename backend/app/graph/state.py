"""Typed shared LangGraph state definition for MindBridge AI multi-agent system."""

from typing import Any, Literal, TypedDict


class AgentState(TypedDict):
    """Shared state flowing through Supervisor, specialized agents, safety node, and recovery."""

    user_id: str
    user_role: Literal["caregiver", "patient"]
    patient_id: str
    conversation_id: str
    language: str
    user_message: str
    recent_context: str

    # Supervisor routing outputs
    detected_intent: str
    selected_agent: str
    routing_confidence: float
    routing_reason: str

    # Context, RAG & tool outputs
    relevant_context: dict[str, Any]
    grounded_context_text: str
    retrieved_memories: list[dict[str, Any]]
    retrieval_metadata: dict[str, Any]
    tool_results: dict[str, Any]
    tools_executed: list[str]
    pipeline_steps: list[str]
    safety_passed: bool
    safety_notes: str

    # Output & execution tracking
    final_response: str
    error: str | None
    iterations: int
    max_iterations: int
    status: Literal["in_progress", "completed", "fallback_recovered", "error"]
    llm_provider: str
    llm_is_mock: bool
    llm_status: str
