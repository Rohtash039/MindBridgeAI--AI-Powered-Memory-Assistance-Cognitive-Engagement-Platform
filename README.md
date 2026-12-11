# MindBridge AI

**AI-Powered Memory Assistance & Cognitive Engagement Platform**

MindBridge AI is a full-stack, multilingual, non-clinical cognitive engagement and reminiscence support application built with FastAPI, LangGraph, MongoDB Atlas Vector Search, and React + TypeScript, with cultural and linguistic support tailored for India and the North Eastern Region (NER).

> **Non-Clinical Disclaimer:** MindBridge AI is a non-clinical cognitive engagement and lifestyle assistance platform. It does **not** diagnose, treat, prevent, or clinically monitor dementia or any medical condition.

---

## Table of Contents

1. [Overview](#overview)
2. [Key Features](#key-features)
3. [Tech Stack](#tech-stack)
4. [Architecture](#architecture)
5. [Folder Structure](#folder-structure)
6. [Prerequisites](#prerequisites)
7. [Installation](#installation)
8. [Configuration & Environment Variables](#configuration--environment-variables)
9. [Running the Application](#running-the-application)
10. [Usage Examples](#usage-examples)
11. [API Endpoints](#api-endpoints)
12. [Database Schema](#database-schema)
13. [Testing](#testing)
14. [Deployment](#deployment)
15. [Troubleshooting](#troubleshooting)
16. [Future Improvements](#future-improvements)
17. [Documentation Index](#documentation-index)
18. [Contributing, License & Authors](#contributing-license--authors)

---

## Overview

### The Problem It Solves

Older adults experiencing memory challenges benefit from calm, familiar conversation, personal reminiscence, gentle cognitive activities, and predictable daily reminders. However, generic AI chatbots can hallucinate personal facts, expose sensitive data across users, offer unsafe medical advice, or lack support for regional Indian and North Eastern languages.

MindBridge AI addresses these gaps by:
- **Grounding memory recall strictly in caregiver-verified records:** Personal memories submitted by patients or caregivers remain `pending` and excluded from AI retrieval until an authorized caregiver explicitly approves them.
- **Enforcing server-side isolation and safety guardrails:** An 8-node LangGraph workflow routes requests to specialized agents, checks patient ownership at every tool call, keeps reminders strictly read-only for the AI, and refuses ungrounded or clinical queries.
- **Supporting 9 Pan-India and NER languages:** UI, AI prompts, and cross-lingual RAG work across English, Hindi, Assamese, Bengali, Meiteilon (Manipuri), Bodo, Khasi, Garo, and Mizo.

### Who It Is For

- **Patients (Patient Portal):** Interact with a calm AI companion, browse or submit personal memories for review, play 4 accessible cognitive games, view caregiver-managed reminders, check personal activity history, and switch languages.
- **Caregivers (Caregiver Studio):** Register accounts, provision and manage patient profiles (patients cannot self-register), review/approve/reject personal memories, manage reminders, and view non-clinical engagement analytics.

---

## Key Features

- **Verified-Only Chunked RAG Pipeline:**
  - Memories start as `status="pending"` (`is_verified_by_caregiver=False`) and are excluded from retrieval until approved by an authorized caregiver.
  - Approved memories are normalized (`normalize_memory_text`), split into overlapping word-boundary chunks (`chunk_memory_text`), embedded with `models/gemini-embedding-001` (`output_dimensionality=768`, asymmetric `RETRIEVAL_DOCUMENT` / `RETRIEVAL_QUERY` task types), and tracked with indexing status (`indexed` / `indexing_failed` / `not_indexed`).
  - Queries apply database-level pre-filtering (`patient_id`, `status`, `is_verified_by_caregiver`), similarity threshold enforcement (`RAG_SIMILARITY_THRESHOLD`), deduplication, and source attribution.
  - When `MONGODB_URI` is unconfigured, `MongoAtlasVectorStore` runs an explicit `local_dev_cosine_fallback` mode and reports `atlas_vector_search_active: false`.
- **8-Node LangGraph Multi-Agent Workflow:**
  - `supervisor` classifies intent and routes conditionally to `conversation_agent`, `memory_rag_agent`, `game_agent`, `activity_agent`, or `reminder_agent` (read-only), then passes through `safety_validation` before `END` (or `error_recovery` on failure/block).
  - Returns a sanitized **Live Agent Execution Trace** and logs non-sensitive trace metadata to `agent_execution_logs`.
- **4 Interactive Cognitive Games:**
  - **Memory Match** (`memory_match`), **Picture Recall** (`picture_recall`), **Number Sequence** (`number_sequence`), and **Word Association** (`word_association`), each supporting `easy`, `medium`, and `hard` difficulties with encouraging, non-clinical feedback.
- **9-Language Support (Pan-India + NER):**
  - Localized UI, cognitive game packs, and AI prompts across **English (`en`), Hindi (`hi`), Assamese (`as`), Bengali (`bn`), Meiteilon / Manipuri (`mni`), Bodo (`brx`), Khasi (`kha`), Garo (`grt`), and Mizo (`lus`)**.
  - Browser Web Speech API input/output is active for `en-IN`, `hi-IN`, and OS-dependent `bn-IN`; Bhashini and AI4Bharat interfaces are integrated for regional NMT/voice when configured via `.env`.
- **Security & Role-Based Access Control (RBAC):**
  - JWT Bearer authentication, Argon2id password/PIN hashing, AES-256-GCM field-level encryption for sensitive patient fields, PIN brute-force lockout, sliding-window API rate limiting, and server-side caregiver-patient ownership checks.

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Backend API** | Python 3.12, FastAPI, Uvicorn, Pydantic v2, `pydantic-settings`, HTTPX, NumPy |
| **Agentic AI & RAG** | LangGraph (`StateGraph` + `MemorySaver`), LangChain Core, `langchain-google-genai` (`gemini-2.5-flash`, `models/gemini-embedding-001`), `langchain-openai` (`gpt-4o-mini`, `text-embedding-3-small`) |
| **Database & Vector Search** | MongoDB Atlas via PyMongo native `AsyncMongoClient` + `$vectorSearch` (with local `InMemoryAsyncDatabase` & cosine fallback when `MONGODB_URI` is empty) |
| **Security** | `PyJWT` (HS256), `argon2-cffi` (Argon2id), `cryptography` (AES-256-GCM), `PinLockoutManager`, `SlidingWindowRateLimiter` |
| **Frontend** | React 18, TypeScript 5.7, Vite 6, Tailwind CSS v4 (`@tailwindcss/vite`), React Router v7, Axios, Recharts, Lucide React |
| **Testing** | Backend: `pytest`, `pytest-asyncio`, `httpx` · Frontend: `vitest`, `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`, `jsdom` |

---

## Architecture

### High-Level System Architecture

```mermaid
flowchart TB
    subgraph UI["Frontend (React + Vite + TypeScript + Tailwind v4)"]
        PUI["Patient Portal<br/>(Login, AI Companion, Memories, 4 Games, Reminders, History, Language)"]
        CUI["Caregiver Studio<br/>(Login, Patients, Memory Management & Approval, Reminders, Analytics)"]
    end

    subgraph API["FastAPI Backend (/api/v1)"]
        AUTH["JWT Auth + Argon2id + PIN Lockout + Rate Limiter"]
        SVC["RBAC & Domain Services<br/>(Patient Isolation, AES-256-GCM, Memory Lifecycle, Games, Reminders)"]
    end

    subgraph AG["LangGraph 8-Node Multi-Agent Orchestrator"]
        SUP["supervisor"]
        CONV["conversation_agent"]
        MEM["memory_rag_agent"]
        GAME["game_agent"]
        ACT["activity_agent"]
        REM["reminder_agent (Read-Only)"]
        SAFE["safety_validation"]
        ERR["error_recovery"]
    end

    subgraph DATA["Providers & Persistence"]
        LLM["Gemini 2.5 Flash / OpenAI / Local Mock Fallback"]
        EMB["Gemini Embedding 001 (768d) / OpenAI / Deterministic 128d Fallback"]
        VEC["MongoAtlasVectorStore ($vectorSearch / Cosine Fallback)"]
        MONGO[("MongoDB Atlas via PyMongo AsyncMongoClient")]
    end

    PUI --> AUTH
    CUI --> AUTH
    AUTH --> SVC
    SVC --> SUP
    SUP --> CONV & MEM & GAME & ACT & REM
    CONV & MEM & GAME & ACT & REM --> SAFE
    SAFE --> LLM
    MEM --> VEC
    VEC --> EMB
    VEC --> MONGO
    SUP -.error.-> ERR
    SAFE -.blocked.-> ERR
```

### How the Main Parts Work Together

1. **Authentication & Isolation:** Caregivers register and sign in with email + password; patients sign in only with a caregiver-provisioned `patient_code` + 4-digit PIN. Every protected endpoint and agent tool calls `resolve_authorized_patient_id()` to enforce patient isolation.
2. **Caregiver-Gated RAG:** New memories are saved with `status="pending"` and `is_verified_by_caregiver=False`. Only when an authorized caregiver calls `POST /api/v1/memories/{memory_id}/review` with approval does `MemoryService` normalize, chunk, embed, and index the memory in `MongoAtlasVectorStore`. Rejecting or deleting a memory clears its vectors.
3. **LangGraph Execution:** `POST /api/v1/agents/chat` loads conversation history, compiles the `StateGraph` (`compile_mindbridge_graph`), routes from `supervisor` to one specialized worker agent, executes authorized tools via `AuthorizedToolContext`, validates non-clinical safety and grounding in `safety_validation`, persists the conversation turn, and stores a sanitized log in `agent_execution_logs`.

---

## Folder Structure

```text
.
├── README.md                                 # Project overview, setup, API, schema, and usage guide
├── .gitignore                                # Git ignore rules for Python venvs, .env files, node_modules, builds
├── docs/                                     # Detailed architecture, RAG, agent workflow, API, DB, and test docs
│   ├── agentic_ai_workflow.md                # Deep-dive on agentic state, routing, and tool authorization
│   ├── agentic_workflow.md                   # LangGraph node diagram and execution trace summary
│   ├── api_documentation.md                  # Endpoint summary for /api/v1
│   ├── architecture.md                       # System architecture diagram and module overview
│   ├── database_design.md                    # Collection relationships, indexes, and security notes
│   ├── project_report_outline.md             # Academic project report outline
│   ├── rag_pipeline.md                       # Chunking, embedding dimensions, and Atlas vector index spec
│   ├── security.md                           # Security and privacy controls overview
│   ├── setup.md                              # Local setup and synthetic demo account notes
│   ├── testing_and_evaluation.md             # Evaluation suite and comparison notes
│   └── testing.md                            # Test suite coverage summary
├── backend/
│   ├── .env.example                          # Backend environment variable template
│   ├── pyproject.toml                        # Pytest configuration (asyncio_mode = "auto", testpaths)
│   ├── requirements.txt                      # Python backend dependencies
│   ├── app/
│   │   ├── main.py                           # FastAPI app factory, lifespan startup, CORS, /health endpoints
│   │   ├── agents/
│   │   │   ├── evaluator.py                  # 6-case synthetic Agentic AI benchmark runner
│   │   │   └── runner.py                     # Invokes LangGraph workflow, persists turns & execution logs
│   │   ├── api/v1/
│   │   │   ├── router.py                     # Aggregates all /api/v1 routers
│   │   │   ├── auth.py                       # Caregiver registration/login, patient PIN login, /me, language
│   │   │   ├── patients.py                   # Caregiver-controlled patient provisioning & updates
│   │   │   ├── caregivers.py                 # Caregiver Studio overview endpoint
│   │   │   ├── memories.py                   # Memory CRUD and caregiver approval/rejection workflow
│   │   │   ├── reminders.py                  # Caregiver-managed reminders (patient/AI read-only)
│   │   │   ├── games.py                      # 4-game catalog and session tracking endpoints
│   │   │   ├── analytics.py                  # Non-clinical participation summary endpoint
│   │   │   ├── agents.py                     # /agents/status, /chat, /logs, and /evaluate endpoints
│   │   │   ├── conversations.py              # Persistent conversation history endpoints
│   │   │   └── voice.py                      # Language capability matrix, TTS/STT fallback, NMT translation
│   │   ├── core/
│   │   │   ├── config.py                     # Typed Pydantic Settings loaded from backend/.env
│   │   │   ├── exceptions.py                 # AppError hierarchy and FastAPI exception handlers
│   │   │   └── logging.py                    # Application logger configuration
│   │   ├── database/
│   │   │   ├── client.py                     # PyMongo AsyncMongoClient & InMemoryAsyncDatabase fallback
│   │   │   ├── indexes.py                    # Operational MongoDB indexes & Atlas Vector Search index JSON
│   │   │   └── seed.py                       # Synthetic demo accounts, memories, reminders & game sessions
│   │   ├── graph/
│   │   │   ├── state.py                      # Shared AgentState TypedDict for LangGraph
│   │   │   ├── prompts.py                    # System & multilingual prompts for supervisor and workers
│   │   │   ├── routing.py                    # Conditional routing functions between graph nodes
│   │   │   ├── nodes.py                      # Implementations of all 8 LangGraph nodes
│   │   │   └── workflow.py                   # Compiles the 8-node StateGraph with MemorySaver checkpointer
│   │   ├── models/
│   │   │   └── collections.py                # Collection name constants, ObjectId & serialization helpers
│   │   ├── schemas/                          # Pydantic request/response models per domain
│   │   ├── security/
│   │   │   ├── dependencies.py               # JWT Bearer auth, rate-limit check, patient access resolution
│   │   │   ├── encryption.py                 # AES-256-GCM FieldEncryptor
│   │   │   ├── hashing.py                    # Argon2id secret hashing and verification
│   │   │   ├── jwt.py                        # JWT access token creation & decoding
│   │   │   └── rate_limit.py                 # In-memory PinLockoutManager & SlidingWindowRateLimiter
│   │   ├── services/                         # Domain business logic (auth, memory, game, LLM, voice, etc.)
│   │   ├── tools/                            # Authorized LangChain StructuredTools per agent domain
│   │   └── vectorstore/
│   │       ├── base.py                       # BaseVectorStore interface and search/filter dataclasses
│   │       ├── embeddings.py                 # Gemini Embedding 001, OpenAI, and local 128d fallback
│   │       ├── mongo_atlas.py                # MongoDB Atlas $vectorSearch & local cosine fallback store
│   │       └── rag_utils.py                  # Memory text normalization, chunking, and deduplication
│   └── tests/                                # Pytest unit, integration, security, RAG, and E2E tests
└── frontend/
    ├── .env.example                          # Frontend environment variable template
    ├── index.html                            # HTML shell with Noto Sans / Bengali / Devanagari / Meetei Mayek fonts
    ├── package.json                          # Frontend dependencies and npm scripts
    ├── tsconfig.json                         # TypeScript compiler configuration
    ├── vite.config.ts                        # Vite dev server and Vitest jsdom test configuration
    └── src/
        ├── App.tsx                           # Router and role-guarded Patient & Caregiver routes
        ├── main.tsx                          # React DOM root mount
        ├── index.css                         # Tailwind CSS v4 styles
        ├── components/                       # Shared UI (AgentActivityPanel, NonClinicalBanner, dialogs, states)
        ├── context/                          # AuthContext (JWT/session) and LanguageContext (9-language sync)
        ├── layouts/                          # PatientLayout and CaregiverLayout navigation shells
        ├── pages/
        │   ├── LandingPage.tsx               # Public landing page with portal entry & disclaimer
        │   ├── patient/                      # Patient Login, Dashboard, AI Companion, Memories, Games, Reminders, History, Language
        │   └── caregiver/                    # Caregiver Login, Dashboard, Patients, Memories, Approvals, Reminders, Analytics, Settings
        ├── services/api.ts                   # Typed Axios client for /api/v1 endpoints
        ├── types/index.ts                    # Shared TypeScript interfaces and types
        ├── utils/
        │   ├── translations.ts               # 9-language UI localization dictionary
        │   ├── gameTranslations.ts           # 9-language cognitive game content & prompts
        │   └── speech.ts                     # Browser Web Speech STT/TTS availability and locale helpers
        └── tests/                            # Vitest + React Testing Library test suites
```

---

## Prerequisites

- **Python:** 3.12+ (developed with Python 3.12)
- **Node.js & npm:** Node.js 18+ and npm (verified with Node v24.13.0 / npm 11.6.2)
- **Optional External Services (not required for local in-memory/mock development):**
  - **MongoDB Atlas** cluster (for persistent storage and `$vectorSearch`)
  - **Google Gemini API key** (`GEMINI_API_KEY`) or **OpenAI API key** (`OPENAI_API_KEY`)
  - **Bhashini** (`BHASHINI_API_KEY` + `BHASHINI_USER_ID`) or **AI4Bharat** (`AI4BHARAT_API_KEY`) credentials for regional NMT/voice providers

---

## Installation

### 1. Backend Setup

Move into the `backend` directory, create a fresh Python virtual environment for your OS, and install dependencies:

**Windows (PowerShell):**
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

**macOS / Linux (Bash/Zsh):**
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

### 2. Frontend Setup

In a second terminal, move into `frontend`, install npm packages, and create `.env`:

**Windows (PowerShell):**
```powershell
cd frontend
npm install
Copy-Item .env.example .env
```

**macOS / Linux (Bash/Zsh):**
```bash
cd frontend
npm install
cp .env.example .env
```

---

## Configuration & Environment Variables

### Backend (`backend/.env`)

Defined in `backend/app/core/config.py` and `backend/.env.example`. Replace placeholder values with your own secrets; never commit real credentials.

| Variable | Default / Placeholder | Description |
|---|---|---|
| `APP_NAME` | `MindBridge AI` | Application display name |
| `ENVIRONMENT` | `development` | `development`, `test`, or `production` |
| `LOG_LEVEL` | `INFO` | Python logging level |
| `CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173` | Comma-separated allowed frontend origins |
| `MONGODB_URI` | `""` (empty) | MongoDB Atlas connection string. Leave empty for explicit `local_dev_in_memory` mode |
| `MONGODB_DB_NAME` | `mindbridge_ai` | MongoDB database name |
| `MONGODB_VECTOR_INDEX_NAME` | `reminiscence_memory_vector_index` | Atlas Vector Search index name on `reminiscence_memories` |
| `JWT_SECRET_KEY` | `change-me-to-a-secure-random-jwt-secret-key-min-32-chars` | HS256 JWT signing key (must be >= 32 chars and not contain `change-me` in `production`) |
| `JWT_ALGORITHM` | `HS256` | JWT signing algorithm |
| `JWT_ACCESS_TOKEN_EXPIRE_MINUTES` | `120` | Access token lifetime in minutes |
| `ENCRYPTION_KEY` | `change-me-32-byte-aes256-key-prod!` | 32-byte URL-safe base64 key or 64-char hex string for AES-256-GCM (must not contain `change-me` in `production`) |
| `LLM_PROVIDER` | `gemini` | `"gemini"`, `"openai"`, or `"mock"` |
| `GEMINI_API_KEY` | `""` | Google Gemini API key (if blank when `LLM_PROVIDER=gemini`, falls back to `mock_dev_fallback`) |
| `GEMINI_MODEL` | `gemini-2.5-flash` | Gemini chat model |
| `GEMINI_EMBEDDING_MODEL` | `models/gemini-embedding-001` | Gemini embedding model |
| `GEMINI_EMBEDDING_DIMENSIONS` | `768` | Output dimensionality (`128`–`3072`; `768` matches default Atlas index spec) |
| `OPENAI_API_KEY` | `""` | OpenAI API key (used if `LLM_PROVIDER=openai`) |
| `OPENAI_MODEL` | `gpt-4o-mini` | OpenAI chat model |
| `OPENAI_EMBEDDING_MODEL` | `text-embedding-3-small` | OpenAI embedding model |
| `LLM_TIMEOUT_SECONDS` | `25` | Timeout for LLM provider calls |
| `LLM_MAX_TOKENS` | `700` | Maximum tokens generated per LLM call |
| `RAG_TOP_K` | `4` | Number of memory chunks retrieved (`1`–`10`) |
| `RAG_SIMILARITY_THRESHOLD` | `0.18` | Minimum similarity score (`0.0`–`1.0`) for RAG context inclusion |
| `PIN_MAX_ATTEMPTS` | `5` | Failed patient PIN attempts before temporary lockout |
| `PIN_LOCKOUT_SECONDS` | `300` | Lockout duration in seconds |
| `RATE_LIMIT_REQUESTS_PER_MINUTE` | `120` | Sliding-window API request limit per client key |
| `BHASHINI_API_KEY` | `""` | Optional Bhashini ULCA API key for regional translation |
| `BHASHINI_USER_ID` | `""` | Optional Bhashini user ID |
| `AI4BHARAT_API_KEY` | `""` | Optional AI4Bharat API key |

> **Production Startup Guardrail:** When `ENVIRONMENT=production`, `create_app()` refuses to start if `JWT_SECRET_KEY` is shorter than 32 characters or contains `change-me`, or if `ENCRYPTION_KEY` contains `change-me`.

### Frontend (`frontend/.env`)

| Variable | Default | Description |
|---|---|---|
| `VITE_API_BASE_URL` | `http://127.0.0.1:8002/api/v1` | Base URL for backend API requests |

---

## Running the Application

### Development Mode

1. **Start the Backend (Port 8002):**
   ```bash
   cd backend
   uvicorn app.main:app --reload --host 127.0.0.1 --port 8002
   ```
   - OpenAPI / Swagger UI: `http://127.0.0.1:8002/docs`
   - Health check: `http://127.0.0.1:8002/health`
   - In `ENVIRONMENT=development`, `seed_synthetic_demo_data()` automatically populates synthetic demo accounts, sample memories (2 approved + 1 pending), 2 reminders, and 4 game sessions if the `users` collection is empty.

2. **Start the Frontend (Port 5173):**
   ```bash
   cd frontend
   npm run dev -- --host --port 5173
   ```
   - Open `http://localhost:5173` (or `http://127.0.0.1:5173`).

### Production Mode

1. **Backend:**
   - Set `ENVIRONMENT=production`, strong `JWT_SECRET_KEY` and `ENCRYPTION_KEY`, `MONGODB_URI`, `GEMINI_API_KEY` (or `OPENAI_API_KEY`), and production `CORS_ORIGINS` in `backend/.env`.
   - Ensure the Atlas Vector Search index (`reminiscence_memory_vector_index`) exists on `reminiscence_memories`.
   - Run with a single worker (see [Deployment](#deployment) regarding in-memory state):
     ```bash
     cd backend
     uvicorn app.main:app --host 0.0.0.0 --port 8002
     ```

2. **Frontend:**
   - Set `VITE_API_BASE_URL` in `frontend/.env` to your deployed backend URL, then build static assets:
     ```bash
     cd frontend
     npm run build
     ```
   - Output is written to `frontend/dist/`. To preview the production build locally:
     ```bash
     npm run preview -- --host --port 4173
     ```

---

## Usage Examples

### Using the Demo Accounts (Development Mode)

- **Patient Portal (`/patient/login`):**
  - **Patient ID:** `NER101`
  - **PIN:** `1234`
  - *(Patient self-registration is disabled; caregivers provision new patients in Caregiver Studio.)*
- **Caregiver Studio (`/caregiver/login`):**
  - **Email:** `caregiver@dementiacare.demo`
  - **Password:** `CaregiverDemo123!`

### Typical Caregiver -> Patient RAG Flow

1. Sign in to **Caregiver Studio** (`/caregiver/login`) and open **Memory Approvals** (`/caregiver/approvals`) to inspect the seeded pending memory (`Sample Draft: Autumn Hill Picnic (Pending Approval)`).
2. Approve a pending memory so `MemoryService` normalizes, chunks, embeds, and indexes it.
3. Sign in to the **Patient Portal** (`/patient/login`) as `NER101`, open **AI Companion** (`/patient/companion`), and ask *"What was my favourite hobby?"* to see grounded recall with source attribution and the **Live Agent Execution Trace**.

### Example API Calls (`curl`)

Check backend health, database mode, vector store status, and LLM provider status:
```bash
curl http://127.0.0.1:8002/api/v1/health
```

Authenticate as the demo patient and send a message to the LangGraph agent workflow:
```bash
curl -X POST http://127.0.0.1:8002/api/v1/auth/login-patient \
  -H "Content-Type: application/json" \
  -d '{"patient_code": "NER101", "pin": "1234"}'
```

```bash
curl -X POST http://127.0.0.1:8002/api/v1/agents/chat \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"message": "What was my favourite hobby?", "language": "en"}'
```

---

## API Endpoints

All routes are served under `/api/v1` (except `/health`, which is available at both `/health` and `/api/v1/health`). Protected endpoints require `Authorization: Bearer <JWT>`. Full OpenAPI docs are available at `/docs`.

> **Role Provisioning Rule:** Caregivers register via `POST /api/v1/auth/register-caregiver`. Patients cannot self-register; caregivers create patient profiles via `POST /api/v1/patients`.

| Group | Method & Path | Access | Purpose |
|---|---|---|---|
| **Health** | `GET /health`, `GET /api/v1/health` | Public | Database mode, vector store status, LLM provider status |
| **Auth** | `POST /api/v1/auth/register-caregiver` | Public | Register caregiver (Argon2id password hash) |
| **Auth** | `POST /api/v1/auth/login-caregiver` | Public | Caregiver email/password login -> JWT |
| **Auth** | `POST /api/v1/auth/login-patient` | Public | Patient code/PIN login with lockout protection -> JWT |
| **Auth** | `GET /api/v1/auth/me` | Authenticated | Current user context |
| **Auth** | `PATCH /api/v1/auth/me/language` | Authenticated | Persist `preferred_language` (`en`, `hi`, `as`, `bn`, `mni`, `brx`, `kha`, `grt`, `lus`) |
| **Patients** | `POST /api/v1/patients` | Caregiver | Provision patient profile & caregiver link (AES-256-GCM fields) |
| **Patients** | `GET /api/v1/patients` | Authenticated | List authorized patients |
| **Patients** | `GET /api/v1/patients/{patient_id}` | Authorized | Fetch patient profile |
| **Patients** | `PATCH /api/v1/patients/{patient_id}` | Caregiver | Update patient profile or reset PIN |
| **Caregivers** | `GET /api/v1/caregivers/dashboard-overview` | Caregiver | Aggregated overview for Caregiver Studio |
| **Memories** | `POST /api/v1/memories` | Authorized | Submit personal memory (`status="pending"`, unverified until review) |
| **Memories** | `GET /api/v1/memories` | Authorized | Paginated memories (patients see approved + verified only) |
| **Memories** | `POST /api/v1/memories/{memory_id}/review` | Caregiver | Approve/reject memory & trigger RAG indexing/removal |
| **Memories** | `PATCH /api/v1/memories/{memory_id}` | Caregiver | Edit memory & refresh embedding if approved |
| **Memories** | `DELETE /api/v1/memories/{memory_id}` | Caregiver | Delete memory & remove vectors |
| **Reminders** | `POST /api/v1/reminders` | Caregiver | Create reminder |
| **Reminders** | `GET /api/v1/reminders` | Authorized | List reminders (patients & AI agents are read-only) |
| **Reminders** | `PATCH /api/v1/reminders/{reminder_id}` | Caregiver | Update reminder |
| **Reminders** | `DELETE /api/v1/reminders/{reminder_id}` | Caregiver | Delete reminder |
| **Games** | `GET /api/v1/games/catalog` | Public | List the 4 cognitive games |
| **Games** | `POST /api/v1/games/sessions` | Authorized | Start a game session |
| **Games** | `POST /api/v1/games/sessions/{session_id}/complete` | Authorized | Save completed or interrupted session |
| **Games** | `GET /api/v1/games/sessions` | Authorized | List recent game sessions |
| **Analytics** | `GET /api/v1/analytics/summary` | Authorized | Non-clinical participation metrics |
| **Agents** | `GET /api/v1/agents/status` | Public | LangGraph 8-node list, LLM, vector status & Atlas index JSON |
| **Agents** | `POST /api/v1/agents/chat` | Authorized | Invoke LangGraph Supervisor multi-agent workflow |
| **Agents** | `GET /api/v1/agents/logs` | Authorized | List sanitized agent execution logs |
| **Agents** | `POST /api/v1/agents/evaluate` | Authorized | Run synthetic 6-case Agentic AI evaluation benchmark |
| **Conversations** | `GET /api/v1/conversations` | Authorized | List persistent chat histories |
| **Conversations** | `GET /api/v1/conversations/{conversation_id}` | Authorized | Fetch single conversation detail |
| **Voice** | `GET /api/v1/voice/status` | Public | 9-language UI/AI/RAG/Voice capability matrix & provider status |
| **Voice** | `POST /api/v1/voice/transcribe-fallback` | Authenticated | Text fallback endpoint when STT is unavailable |
| **Voice** | `POST /api/v1/voice/synthesize-preview` | Authenticated | TTS locale helper (`en-IN`, `hi-IN`, `bn-IN`, etc.) |
| **Voice** | `POST /api/v1/voice/translate` | Authenticated | Cached Bhashini / AI4Bharat NMT translation with fallback status |

---

## Database Schema

MindBridge AI uses MongoDB via `pymongo.AsyncMongoClient` (or `InMemoryAsyncDatabase` in local dev when `MONGODB_URI` is empty). Indexes are created automatically on startup by `ensure_indexes()` (`backend/app/database/indexes.py`).

```mermaid
erDiagram
    USERS ||--o{ CAREGIVER_PATIENT_RELATIONSHIPS : "manages"
    PATIENTS ||--o{ CAREGIVER_PATIENT_RELATIONSHIPS : "linked_to"
    PATIENTS ||--o{ REMINISCENCE_MEMORIES : "owns"
    PATIENTS ||--o{ CONVERSATIONS : "participates_in"
    PATIENTS ||--o{ GAME_SESSIONS : "plays"
    PATIENTS ||--o{ ACTIVITY_REPORTS : "summarized_in"
    PATIENTS ||--o{ REMINDERS : "receives"
    PATIENTS ||--o{ AGENT_EXECUTION_LOGS : "traced_for"
```

### Collections & Indexes

| Collection | Key Fields | Indexes & Security Notes |
|---|---|---|
| `users` | `_id`, `full_name`, `email`, `password_hash`, `role`, `preferred_language`, `is_active` | Unique index on `email`; `password_hash` uses Argon2id |
| `patients` | `_id`, `full_name`, `patient_code`, `pin_hash`, `age`, `preferred_language`, `region`, `interests`, `emergency_contact_phone_enc`, `comfort_notes_enc`, `created_by` | Unique index on `patient_code`; PIN hashed with Argon2id; contact & comfort notes encrypted with AES-256-GCM |
| `caregiver_patient_relationships` | `_id`, `caregiver_id`, `patient_id`, `relationship_label`, `status` | Compound unique index on `(caregiver_id, patient_id)` |
| `reminiscence_memories` | `_id`, `patient_id`, `title`, `description`, `category`, `related_people`, `event_date`, `language`, `status`, `is_verified_by_caregiver`, `embedding`, `chunks`, `embedding_metadata`, `audit_log` | Compound index `(patient_id, status, is_verified_by_caregiver)` + Atlas Vector Search index on `embedding` |
| `conversations` | `_id`, `patient_id`, `actor_id`, `title`, `language`, `messages[]`, `created_at`, `updated_at` | Index `(patient_id, updated_at DESC)` |
| `game_sessions` | `_id`, `patient_id`, `game_type`, `difficulty`, `status`, `attempts`, `correct_matches`, `total_items`, `duration_seconds`, `encouraging_feedback`, `started_at`, `completed_at` | Index `(patient_id, started_at DESC)` |
| `activity_reports` | `_id`, `patient_id`, `generated_by`, `period_days`, `summary`, `generated_at` | Index `(patient_id, generated_at DESC)` |
| `reminders` | `_id`, `patient_id`, `title`, `description`, `category`, `scheduled_for`, `recurrence`, `is_active`, `created_by` | Index `(patient_id, scheduled_for ASC)`; caregiver-only writes |
| `agent_execution_logs` | `_id`, `trace_id`, `patient_id`, `actor_id`, `conversation_id`, `detected_intent`, `selected_agent`, `tools_executed`, `retrieval_performed`, `status`, `latency_ms`, `created_at` | Index `(patient_id, created_at DESC)`; sanitized (no raw prompts, CoT, or secrets) |

### MongoDB Atlas Vector Search Index (`reminiscence_memory_vector_index`)

Create this Search Index on the `reminiscence_memories` collection in MongoDB Atlas (adjust `numDimensions` if you change `GEMINI_EMBEDDING_DIMENSIONS` or switch embedding providers):

```json
{
  "name": "reminiscence_memory_vector_index",
  "type": "vectorSearch",
  "definition": {
    "fields": [
      {
        "type": "vector",
        "path": "embedding",
        "numDimensions": 768,
        "similarity": "cosine"
      },
      { "type": "filter", "path": "patient_id" },
      { "type": "filter", "path": "status" },
      { "type": "filter", "path": "is_verified_by_caregiver" },
      { "type": "filter", "path": "language" }
    ]
  }
}
```

---

## Testing

### Backend (Pytest + HTTPX + Pytest-asyncio)

Run from `backend/` with your virtual environment activated:
```bash
pytest tests -c pyproject.toml -v
```

Backend test modules (`backend/tests/`):
- `test_auth_security.py` — Argon2id hashing, AES-256-GCM encryption/decryption, JWT validation, production secret startup checks, RBAC isolation, PIN lockout & reset.
- `test_memories_rag.py` — Memory submission (`pending`), caregiver approval/rejection, text normalization & chunking, RAG exclusion of unverified memories, cross-patient isolation.
- `test_vector_and_llm_providers.py` — Gemini Embedding 001 (`RETRIEVAL_DOCUMENT` / `RETRIEVAL_QUERY`), Atlas `$vectorSearch` pipeline construction, fallback behavior, and `indexing_failed` tracking.
- `test_agents_langgraph.py` — 8-node LangGraph routing, read-only reminder enforcement, safety validation, and conversation isolation.
- `test_evaluation_suite.py` — 6-case synthetic Agentic AI evaluation suite.
- `test_games_reminders_analytics.py` — Cognitive game catalog/sessions, reminders RBAC, and participation summary metrics.
- `test_health_voice_conversations.py` — `/health`, voice capability reporting, translation fallback, and conversation persistence.
- `test_multilingual_workflows.py` — 9-language preference persistence, prompts, and localized safety refusals.
- `test_security_and_workflows_e2e.py` — End-to-end security boundaries and full caregiver-patient workflows.

### Frontend (TypeScript Build + Vitest)

Run from `frontend/`:
```bash
npm run build
npm test
```

Frontend test files (`frontend/src/tests/`):
- `App.test.tsx` — Landing page, authentication flows, portal routing, and RBAC redirects.
- `Multilingual.test.tsx` — 9-language UI & game localization packs, `<html lang>` / `localStorage` sync, and honest voice capability flags.
- `WorkflowsAndPortals.test.tsx` — Patient Portal & Caregiver Studio interactive workflows and approval status badges.

---

## Deployment

No `Dockerfile`, `docker-compose.yml`, or CI/CD deployment manifests are included in the repository yet. To deploy manually:

1. **Database:** Provision a MongoDB Atlas cluster and create the `reminiscence_memory_vector_index` vector search index on `reminiscence_memories`.
2. **Backend:** Deploy the FastAPI service (`uvicorn app.main:app --host 0.0.0.0 --port 8002`) behind HTTPS with `ENVIRONMENT=production`, a valid `MONGODB_URI`, `GEMINI_API_KEY` (or `OPENAI_API_KEY`), strong `JWT_SECRET_KEY` and `ENCRYPTION_KEY`, and `CORS_ORIGINS` set to your frontend origin.
3. **Frontend:** Build static assets (`npm run build` in `frontend/`) with `VITE_API_BASE_URL` pointing to your deployed backend `/api/v1` URL, and serve `frontend/dist/` from any static host or reverse proxy.
4. **Worker Scaling Note:** `SlidingWindowRateLimiter`, `PinLockoutManager`, and LangGraph's `MemorySaver` checkpointer store state in single-process memory. Run a single Uvicorn worker until backed by Redis/shared storage.

- **TODO:** Confirm target deployment platform/hosting setup (e.g., Docker, cloud PaaS, reverse proxy) if deployment configs should be added.

---

## Troubleshooting

- **Virtual environment activation fails on Windows (`backend/.venv/bin` vs `Scripts`):**
  If a `.venv` folder was created on macOS/Linux, recreate it locally on Windows with `python -m venv .venv` and activate via `.\.venv\Scripts\Activate.ps1`.
- **`/health` shows `local_dev_in_memory`, `local_dev_cosine_fallback`, or `mock_dev_fallback`:**
  This is expected when `MONGODB_URI` or `GEMINI_API_KEY` / `OPENAI_API_KEY` is blank in `backend/.env`. Add valid credentials and restart the backend to activate MongoDB Atlas `$vectorSearch` and live LLM/embedding providers.
- **Backend refuses to start when `ENVIRONMENT=production`:**
  `create_app()` blocks startup if `JWT_SECRET_KEY` is under 32 characters or contains `change-me`, or if `ENCRYPTION_KEY` contains `change-me`. Generate strong random values for both.
- **`429 RATE_LIMITED` during Patient PIN Login or API calls:**
  After 5 failed PIN attempts (`PIN_MAX_ATTEMPTS=5`), the patient account is locked for `PIN_LOCKOUT_SECONDS=300` (5 minutes), or a caregiver can reset the patient's PIN via `PATCH /api/v1/patients/{patient_id}`. General API traffic is capped at `RATE_LIMIT_REQUESTS_PER_MINUTE=120`.
- **CORS errors in browser:**
  Ensure the exact frontend URL (e.g., `http://localhost:5173`) is listed in `CORS_ORIGINS` inside `backend/.env` and restart Uvicorn.
- **Voice input/output unavailable for regional NER languages (`as`, `mni`, `brx`, `kha`, `grt`, `lus`):**
  Browser Web Speech supports `en-IN`, `hi-IN`, and OS-dependent `bn-IN`. Regional NER voice & external NMT require `BHASHINI_API_KEY` + `BHASHINI_USER_ID` or `AI4BHARAT_API_KEY` configured in `backend/.env`.

---

## Future Improvements

- **Distributed State for Multi-Worker Production:** Back `SlidingWindowRateLimiter`, `PinLockoutManager`, and LangGraph checkpointing with Redis or MongoDB-backed persistence instead of single-worker in-memory storage.
- **Full Regional Voice Audio Pipelines:** Extend Bhashini / AI4Bharat integrations from NMT text translation to live server-side STT and TTS audio streaming for Assamese, Meiteilon, Bodo, Khasi, Garo, and Mizo.
- **Containerization & CI/CD:** Add `Dockerfile`, `docker-compose.yml`, and automated test/build pipelines.

---

## Documentation Index

- [System Architecture](docs/architecture.md)
- [RAG Pipeline & Vector Index](docs/rag_pipeline.md)
- [Agentic AI & LangGraph Workflow](docs/agentic_workflow.md)
- [Agentic AI Workflow Deep Dive](docs/agentic_ai_workflow.md)
- [Security & Privacy](docs/security.md)
- [Setup & Configuration Guide](docs/setup.md)
- [Testing & Evaluation](docs/testing.md)
- [Testing & Evaluation Report Notes](docs/testing_and_evaluation.md)
- [Database Design](docs/database_design.md)
- [API Reference](docs/api_documentation.md)

---

## Contributing, License & Authors

- **Contributing:** **TODO** — No `CONTRIBUTING.md` or contribution workflow is defined in the repository yet.
- **License:** **TODO** — No `LICENSE` file is present in the repository yet.
- **Authors:** **TODO** — Author/maintainer details are not listed in project metadata (`backend/pyproject.toml`, `frontend/package.json`).
