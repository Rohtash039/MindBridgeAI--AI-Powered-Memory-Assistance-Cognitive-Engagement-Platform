# MindBridge AI — Testing & Evaluation

## 1. Test Commands

```bash
# Backend (Pytest + HTTPX + Pytest-asyncio)
backend/.venv/bin/pytest backend/tests -c backend/pyproject.toml -v

# Frontend (TypeScript + Vite production build + Vitest)
cd frontend && npm run build && npm test
```

## 2. Coverage Summary

- **Auth & Security (`test_auth_security.py`, `test_security_and_workflows_e2e.py`):** Argon2id hashing, AES-256-GCM encryption & corrupted ciphertext handling, production secret startup validation, expired/tampered JWT rejection, caregiver isolation, patient cross-access rejection, PIN lockout + caregiver PIN reset unlock, and CORS preflight.
- **RAG & Approval (`test_memories_rag.py`, `test_vector_and_llm_providers.py`, `test_security_and_workflows_e2e.py`):** Patient memory submission (`Pending`), self-approval 403 block, text normalization & chunking, pending/rejected exclusion (including rejecting previously approved memories), relevant retrieval, irrelevant query rejection, cross-patient isolation, Gemini Embedding 001 `RETRIEVAL_DOCUMENT`/`RETRIEVAL_QUERY` task types, Atlas `$vectorSearch` pre-filter pipeline, and `indexing_failed` handling.
- **LangGraph & Tools (`test_agents_langgraph.py`, `test_evaluation_suite.py`, `test_security_and_workflows_e2e.py`):** 8-node state graph routing (`supervisor`, `conversation_agent`, `memory_rag_agent`, `game_agent`, `activity_agent`, `reminder_agent`, `safety_validation`, `error_recovery`), extended read-only reminder mutation refusal, foreign conversation ID isolation, and 6-case benchmark evaluation.
- **Health, Voice & Multilingual (`test_health_voice_conversations.py`, `test_multilingual_workflows.py`):** 9-language schema/prompt coverage (`en`, `hi`, `as`, `bn`, `mni`, `brx`, `kha`, `grt`, `lus`), login language preference persistence, localized safety refusals, Bhashini/AI4Bharat capability honesty, and `/voice/translate` unconfigured fallback behavior.
- **Frontend (`frontend/src/tests/App.test.tsx`, `WorkflowsAndPortals.test.tsx`, `Multilingual.test.tsx`):** Full 9-language UI & Cognitive Games localization packs, live language switching + `<html lang>` + `localStorage` sync, honest voice capability flags, Patient/Caregiver portals, RBAC redirects, and `Approved (Demo)` badges.
