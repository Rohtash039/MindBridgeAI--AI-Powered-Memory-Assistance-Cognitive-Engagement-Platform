# MindBridge AI — Agentic AI & LangGraph Workflow

## 1. Multi-Agent Nodes (`backend/app/graph/workflow.py`)

```mermaid
flowchart TD
    START((START)) --> SUP["Supervisor Agent<br/>(Intent Classification & Auth Check)"]
    SUP -->|"memory_recall"| MEM["Memory RAG Agent<br/>(search_verified_memories, retrieve_memory_details, get_memory_sources)"]
    SUP -->|"general_conversation"| CONV["Conversation Agent"]
    SUP -->|"game_recommendation"| GAME["Game Agent<br/>(get_available_games, get_recent_game_activity, recommend_cognitive_game)"]
    SUP -->|"activity_analysis"| ACT["Activity Agent<br/>(get_activity_history, get_engagement_summary)"]
    SUP -->|"reminder_inquiry"| REM["Reminder Agent (Read-Only)<br/>(get_upcoming_reminders, get_reminder_details)"]
    SUP -->|"error / max_iterations"| ERR["Error Recovery Node"]

    MEM & CONV & GAME & ACT & REM -->|"response ready"| SAFE["Safety / Validation Node<br/>(Patient Auth, Non-Clinical Guardrail, Grounding Check)"]
    MEM & CONV & GAME & ACT & REM -->|"error"| ERR
    SAFE -->|"passed"| END((END))
    SAFE -->|"blocked"| ERR
    ERR --> END
```

## 2. Shared State & Execution Tracing

`AgentState` (`backend/app/graph/state.py`) shares `user_id`, `user_role`, `patient_id`, `conversation_id`, `detected_intent`, `selected_agent`, `grounded_context_text`, `retrieved_memories`, `retrieval_metadata`, `tools_executed`, `pipeline_steps`, `safety_passed`, `final_response`, `iterations`, and `status`.

Each turn logs a sanitized execution trace to `agent_execution_logs` without storing raw prompts, chain-of-thought, or secrets, and returns a clean step sequence for the UI's **Live Agent Execution Trace** panel (e.g., `User Query → Supervisor Agent → Memory RAG Agent → Vector Search → Context Retrieval → Safety Validation → Gemini Response`).
