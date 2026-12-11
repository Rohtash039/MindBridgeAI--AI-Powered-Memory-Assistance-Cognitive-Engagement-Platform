"""Conditional routing logic for the MindBridge AI LangGraph workflow."""

from typing import Literal

from app.graph.state import AgentState

AgentRoute = Literal[
    "conversation_agent",
    "memory_rag_agent",
    "game_agent",
    "activity_agent",
    "reminder_agent",
    "error_recovery",
]

PostAgentRoute = Literal["safety_validation", "error_recovery"]
PostSafetyRoute = Literal["error_recovery", "end"]


def route_from_supervisor(state: AgentState) -> AgentRoute:
    """Route from Supervisor node to the selected specialized agent or error recovery."""
    if state.get("error"):
        return "error_recovery"
    if state.get("iterations", 0) >= state.get("max_iterations", 6):
        return "error_recovery"

    selected = state.get("selected_agent", "conversation_agent")
    if selected in {
        "conversation_agent",
        "memory_rag_agent",
        "game_agent",
        "activity_agent",
        "reminder_agent",
    }:
        return selected  # type: ignore[return-value]
    return "conversation_agent"


def route_after_agent(state: AgentState) -> PostAgentRoute:
    """Route specialized agent output through Safety Validation or Error Recovery."""
    if state.get("error") or not state.get("final_response"):
        return "error_recovery"
    return "safety_validation"


def route_after_safety(state: AgentState) -> PostSafetyRoute:
    """End execution if safety validation passed, otherwise recover safely."""
    if state.get("error") or not state.get("safety_passed", False):
        return "error_recovery"
    return "end"
