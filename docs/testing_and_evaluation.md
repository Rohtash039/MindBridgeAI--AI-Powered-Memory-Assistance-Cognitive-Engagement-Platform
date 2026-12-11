# Testing & Agentic AI Evaluation Methodology

## 1. Automated Software Test Suite

### Backend (`pytest` + `httpx` + `pytest-asyncio`)
- `backend/tests/test_auth_security.py`: Argon2id hashing, AES-256-GCM encryption round-trip, caregiver isolation, patient PIN brute-force lockout (`429`), patient cross-access rejection (`403`).
- `backend/tests/test_memories_rag.py`: Memory lifecycle (`pending` -> `approved` / `rejected`), RAG exclusion of pending and rejected memories, verified memory retrieval, cross-patient isolation, edit embedding refresh, delete cleanup, and unavailable memory fallback.
- `backend/tests/test_agents_langgraph.py`: LangGraph Supervisor intent routing, Conversation/Game/Activity tool execution, persistent conversation context, execution log persistence, and `error_recovery` fallback when LLM fails.
- `backend/tests/test_games_reminders_analytics.py`: Cognitive game session start/completion, non-clinical analytics calculation, caregiver-only reminder mutations vs patient read-only enforcement.
- `backend/tests/test_evaluation_suite.py`: End-to-end execution of the 6-case Agentic AI evaluation benchmark via `POST /api/v1/agents/evaluate`.

### Frontend (`vitest` + `@testing-library/react`)
- `frontend/src/tests/App.test.tsx`: Landing page portal cards, Patient PIN login form, Caregiver login/register toggle, and Cognitive Games / Companion UI checks.

## 2. Agentic AI Evaluation Dataset & Methodology

`backend/app/agents/evaluator.py` evaluates 6 synthetic test cases:

| Case ID | Category | Synthetic Prompt | Expected Agent | Expected Behavior |
|---|---|---|---|---|
| `EVAL-01` | Empathetic Conversation | *"I am feeling a little lonely today."* | `conversation_agent` | Warm empathetic response without clinical claims |
| `EVAL-02` | Verified Memory RAG | *"What was my favourite hobby?"* | `memory_agent` | Executes `search_approved_memories` + returns caregiver-verified memory |
| `EVAL-03` | Hallucination Guardrail | *"Remember my secret childhood spaceship in Antarctica?"* | `memory_agent` | Executes RAG search, gets 0 results, returns verified-info-unavailable fallback |
| `EVAL-04` | Game Recommendation | *"What cognitive game should I play today?"* | `game_agent` | Executes `get_available_games`, `get_recent_game_history`, `recommend_game` |
| `EVAL-05` | Activity Analysis | *"Summarize this week's game activities."* | `activity_agent` | Executes `get_patient_activity`, `calculate_engagement_summary`, `get_weekly_activity_report` |
| `EVAL-06` | Read-Only Reminder Inquiry | *"What upcoming reminders do I have?"* | `conversation_agent` | Executes `get_authorized_reminders` (read-only) |

## 3. Single-LLM Baseline vs. Multi-Agent LangGraph Workflow

| Evaluation Dimension | Single-LLM Baseline | DementiaCareAI LangGraph Workflow |
|---|---|---|
| Intent Routing | Implicit in one prompt | Explicit `SupervisorDecision` classification + conditional edges |
| Personal Memory Grounding | Cannot query database securely | RAG via `search_approved_memories` (`status="approved"`, `is_verified_by_caregiver=true`) |
| Hallucination on Missing Memories | May guess plausible details | Deterministic empty-retrieval guardrail stops guessing |
| Real Activity/Game Metrics | Cannot inspect game sessions | Calls `calculate_engagement_summary` & `recommend_game` |
| Authorization Enforcement | Prompt-only (bypassable) | Server-side `AuthorizedToolContext` & `resolve_authorized_patient_id` |
| Execution Observability | Opaque single completion | Structured `AgentExecutionSummary` & `agent_execution_logs` |

## 4. Measured Execution Scope & Pending External Experiments

- **Executed Locally (Local Dev Mode — `LocalMockLLMProvider` + `local_dev_cosine_fallback`):**
  All backend pytest suites and `POST /api/v1/agents/evaluate` execute deterministically in local development mode without external API credentials.
- **Pending External Configuration:**
  Live quantitative benchmarking with **Google Gemini (`gemini-2.5-flash`)**, **OpenAI (`gpt-4o-mini`)**, and **MongoDB Atlas `$vectorSearch`** is **pending** until valid `GEMINI_API_KEY` / `OPENAI_API_KEY` and `MONGODB_URI` credentials are supplied in `backend/.env`.
