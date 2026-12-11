# MindBridge AI API Documentation (`/api/v1`)

All endpoints (except `/health`, `/api/v1/health`, `/api/v1/auth/*`, `/api/v1/games/catalog`, and `/api/v1/voice/status`) require `Authorization: Bearer <JWT>`.

> **Non-Clinical Disclaimer:** MindBridge AI is a non-clinical memory assistance and cognitive engagement API. It does not perform medical diagnosis, treatment, or clinical monitoring.

Interactive OpenAPI/Swagger documentation is available at `http://127.0.0.1:8002/docs` when the backend runs on port `8002`.

> **Role Provisioning Rule:** Caregivers can register via `POST /api/v1/auth/register-caregiver` and sign in via `/api/v1/auth/login-caregiver`. Patients cannot self-register (`POST /api/v1/auth/register-patient` does not exist); patients are provisioned exclusively by authorized caregivers via `POST /api/v1/patients` and sign in via `POST /api/v1/auth/login-patient`.

## Endpoint Summary

| Group | Method & Path | Access | Purpose |
|---|---|---|---|
| Health | `GET /health`, `GET /api/v1/health` | Public | Database mode, Atlas Vector status, LLM provider status |
| Auth | `POST /api/v1/auth/register-caregiver` | Public | Register caregiver (Argon2id password hash) |
| Auth | `POST /api/v1/auth/login-caregiver` | Public | Caregiver email/password login -> JWT |
| Auth | `POST /api/v1/auth/login-patient` | Public | Patient code/PIN login with lockout protection -> JWT |
| Auth | `GET /api/v1/auth/me` | Authenticated | Current user context |
| Auth | `PATCH /api/v1/auth/me/language` | Authenticated | Persist user's `preferred_language` (`en`, `hi`, `as`, `bn`, `mni`, `brx`, `kha`, `grt`, `lus`) |
| Patients | `POST /api/v1/patients` | Caregiver | Create patient profile & relationship (AES-256-GCM fields) |
| Patients | `GET /api/v1/patients` | Authenticated | List authorized patients |
| Patients | `GET /api/v1/patients/{id}` | Authorized | Fetch patient profile |
| Patients | `PATCH /api/v1/patients/{id}` | Caregiver | Update patient profile or PIN |
| Caregivers | `GET /api/v1/caregivers/dashboard-overview` | Caregiver | Aggregated overview for Caregiver Studio |
| Memories | `POST /api/v1/memories` | Authorized (Patient / Caregiver) | Submit personal memory (`status="pending"`, unverified until caregiver review) |
| Memories | `GET /api/v1/memories` | Authorized | Paginated memories (patients see approved+verified only) |
| Memories | `POST /api/v1/memories/{id}/review` | Caregiver | Approve/reject memory & trigger RAG indexing/removal |
| Memories | `PATCH /api/v1/memories/{id}` | Caregiver | Edit memory & refresh embedding if approved |
| Memories | `DELETE /api/v1/memories/{id}` | Caregiver | Delete memory & clear vector index |
| Reminders | `POST /api/v1/reminders` | Caregiver | Create reminder |
| Reminders | `GET /api/v1/reminders` | Authorized | Read reminders (AI & patients have read-only access) |
| Reminders | `PATCH /api/v1/reminders/{id}` | Caregiver | Update reminder |
| Reminders | `DELETE /api/v1/reminders/{id}` | Caregiver | Delete reminder |
| Games | `GET /api/v1/games/catalog` | Public | List 4 cognitive games |
| Games | `POST /api/v1/games/sessions` | Authorized | Start game session |
| Games | `POST /api/v1/games/sessions/{id}/complete` | Authorized | Save completed or interrupted session |
| Games | `GET /api/v1/games/sessions` | Authorized | Recent sessions |
| Analytics | `GET /api/v1/analytics/summary` | Authorized | Non-clinical participation metrics |
| Agents | `GET /api/v1/agents/status` | Public | LangGraph architecture, LLM & Atlas vector index spec |
| Agents | `POST /api/v1/agents/chat` | Authorized | Invoke LangGraph Supervisor multi-agent workflow |
| Agents | `GET /api/v1/agents/logs` | Authorized | Sanitized agent execution logs |
| Agents | `POST /api/v1/agents/evaluate` | Authorized | Run synthetic 6-case Agentic AI benchmark |
| Conversations | `GET /api/v1/conversations` | Authorized | Persistent chat histories |
| Conversations | `GET /api/v1/conversations/{id}` | Authorized | Single conversation detail |
| Voice | `GET /api/v1/voice/status` | Public | Granular 9-language UI/AI/RAG/Voice capability matrix & Bhashini/AI4Bharat config status |
| Voice | `POST /api/v1/voice/transcribe-fallback` | Authenticated | Text fallback endpoint |
| Voice | `POST /api/v1/voice/synthesize-preview` | Authenticated | TTS locale helper (`en-IN`, `hi-IN`, `bn-IN`) |
| Voice | `POST /api/v1/voice/translate` | Authenticated | Cached Bhashini / AI4Bharat NMT translation with honest unconfigured fallback |
