# Agentic AI & LangGraph Workflow Documentation

## 1. Core Academic Concepts

1. **What is an LLM?**
   A Large Language Model (LLM) is a transformer-based neural network trained on large text corpora to understand and generate human language, follow instructions, produce structured outputs, and invoke tools.
2. **Why an LLM is used in DementiaCareAI:**
   Elderly users communicate naturally in varied phrasing (e.g., *"I feel lonely"*, *"What did I enjoy doing in the mornings?"*, *"आज कौन सा खेल खेलूँ?"*). An LLM handles natural language intent understanding, empathetic conversation, and grounding retrieved memories into warm, accessible explanations.
3. **What is Agentic AI?**
   Agentic AI combines LLMs with explicit control flow, shared state, specialized roles, external tool execution, authorization checks, and error recovery to complete multi-step goals reliably rather than merely generating single-turn text.
4. **Difference Between a Chatbot and an AI Agent:**
   A traditional chatbot maps a user message directly to an LLM prompt and returns text without inspecting live databases or enforcing workflow state. An AI Agent classifies intent, routes to specialized workers, executes backend tools (with server-side authorization), grounds responses in verified records, and records an auditable execution trace.
5. **Why LangGraph is Used:**
   LangGraph models agent orchestration as an explicit, typed `StateGraph` with deterministic state transitions, conditional edges, cycle/iteration limits, checkpointing (`MemorySaver`), and clean separation between routing, tool execution, and error recovery.

## 2. How the Multi-Agent System Works

### Shared Graph State (`AgentState`)
Defined in `backend/app/graph/state.py`, `AgentState` carries:
- Identity & authorization scope: `user_id`, `user_role`, `patient_id`, `conversation_id`, `language`
- Input & memory context: `user_message`, `recent_context`
- Supervisor decision: `detected_intent`, `selected_agent`, `routing_confidence`, `routing_reason`
- Grounding & tools: `retrieved_memories`, `retrieval_metadata`, `tool_results`, `tools_executed`
- Reliability & telemetry: `final_response`, `error`, `iterations`, `max_iterations`, `status`, `llm_provider`, `llm_is_mock`, `llm_status`

### LangGraph Workflow Diagram

```mermaid
flowchart TD
    START((START)) --> SUP["Supervisor / Orchestrator Node<br/>(Verify auth + classify_intent)"]
    SUP -->|"memory_recall"| MEM["Personal Memory Agent<br/>(search_approved_memories + get_memory_details)"]
    SUP -->|"general_conversation / reminder_inquiry"| CONV["Conversation Companion Agent<br/>(Optional read-only get_authorized_reminders)"]
    SUP -->|"game_recommendation"| GAME["Game Recommendation Agent<br/>(get_available_games + get_recent_game_history + recommend_game)"]
    SUP -->|"activity_analysis"| ACT["Activity Analysis Agent<br/>(get_patient_activity + calculate_engagement_summary + get_weekly_activity_report)"]
    SUP -->|"error / max_iterations"| ERR["Error Recovery Node<br/>(Safe non-technical fallback)"]

    MEM -->|"ok"| END((END))
    CONV -->|"ok"| END
    GAME -->|"ok"| END
    ACT -->|"ok"| END

    MEM -->|"error"| ERR
    CONV -->|"error"| ERR
    GAME -->|"error"| ERR
    ACT -->|"error"| ERR
    ERR --> END
```

## 3. Conditional Routing, Tool Calling, and Authorization

- **Conditional Routing (`backend/app/graph/routing.py`):** `route_from_supervisor` inspects `state["error"]`, `state["iterations"] >= state["max_iterations"]`, and `state["selected_agent"]` to direct execution to the appropriate specialized node or `error_recovery`. `route_after_agent` verifies that `final_response` was produced without errors.
- **Tool Calling (`backend/app/tools/`):** Every tool receives an `AuthorizedToolContext` whose `assert_patient_access()` re-validates `patient_id` ownership against the authenticated user on the server.
- **Conversation Context & Persistence:** `AgentRunnerService` loads the last 6 messages from MongoDB `conversations`, passes them into `AgentState["recent_context"]`, runs the compiled graph with `thread_id=conversation_id`, appends the new turn, and logs a sanitized summary to `agent_execution_logs` (no chain-of-thought or secrets).
- **Error Handling & Fallback:** If an LLM provider times out, raises an exception, or returns empty text, `route_after_agent` routes to `error_recovery_node`, which returns a calm, helpful message (`status="fallback_recovered"`).

## 4. Example Agent Execution Traces

### Trace A — Verified Memory Recall
```json
{
  "detected_intent": "memory_recall",
  "selected_agent": "memory_agent",
  "tools_executed": ["search_approved_memories", "get_memory_details"],
  "retrieval_performed": true,
  "grounded_sources": [
    {
      "memory_id": "674c...",
      "title": "Favourite Hobby: Morning Orchid & Tea Gardening",
      "score": 0.84
    }
  ],
  "iterations": 2,
  "status": "completed"
}
```

### Trace B — Unavailable Personal Memory (Anti-Hallucination)
```json
{
  "detected_intent": "memory_recall",
  "selected_agent": "memory_agent",
  "tools_executed": ["search_approved_memories"],
  "retrieval_performed": true,
  "grounded_sources": [],
  "final_response": "I don't have verified information about that right now. Perhaps your caregiver can help me remember.",
  "status": "completed"
}
```
