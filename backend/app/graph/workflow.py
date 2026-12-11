"""Compiled LangGraph Supervisor multi-agent workflow with Safety Validation & checkpointing."""

from langgraph.checkpoint.memory import MemorySaver
from langgraph.graph import END, START, StateGraph

from app.graph.nodes import build_graph_nodes
from app.graph.routing import (
    route_after_agent,
    route_after_safety,
    route_from_supervisor,
)
from app.graph.state import AgentState
from app.services.llm_provider import BaseLLMProvider
from app.tools.registry import AuthorizedToolContext

_CHECKPOINTER = MemorySaver()


def compile_mindbridge_graph(
    llm: BaseLLMProvider,
    tool_ctx: AuthorizedToolContext,
):
    """Build and compile the supervisor-orchestrated LangGraph StateGraph."""
    nodes = build_graph_nodes(llm=llm, tool_ctx=tool_ctx)

    graph = StateGraph(AgentState)
    graph.add_node("supervisor", nodes["supervisor"])
    graph.add_node("conversation_agent", nodes["conversation_agent"])
    graph.add_node("memory_rag_agent", nodes["memory_rag_agent"])
    graph.add_node("game_agent", nodes["game_agent"])
    graph.add_node("activity_agent", nodes["activity_agent"])
    graph.add_node("reminder_agent", nodes["reminder_agent"])
    graph.add_node("safety_validation", nodes["safety_validation"])
    graph.add_node("error_recovery", nodes["error_recovery"])

    graph.add_edge(START, "supervisor")

    graph.add_conditional_edges(
        "supervisor",
        route_from_supervisor,
        {
            "conversation_agent": "conversation_agent",
            "memory_rag_agent": "memory_rag_agent",
            "game_agent": "game_agent",
            "activity_agent": "activity_agent",
            "reminder_agent": "reminder_agent",
            "error_recovery": "error_recovery",
        },
    )

    for agent_name in [
        "conversation_agent",
        "memory_rag_agent",
        "game_agent",
        "activity_agent",
        "reminder_agent",
    ]:
        graph.add_conditional_edges(
            agent_name,
            route_after_agent,
            {
                "safety_validation": "safety_validation",
                "error_recovery": "error_recovery",
            },
        )

    graph.add_conditional_edges(
        "safety_validation",
        route_after_safety,
        {
            "error_recovery": "error_recovery",
            "end": END,
        },
    )

    graph.add_edge("error_recovery", END)

    return graph.compile(checkpointer=_CHECKPOINTER)
