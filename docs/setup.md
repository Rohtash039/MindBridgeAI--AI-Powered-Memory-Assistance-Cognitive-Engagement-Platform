# MindBridge AI — Setup & Configuration Guide

> **Non-Clinical Notice:** MindBridge AI is a non-clinical cognitive engagement and lifestyle assistance platform. It does not diagnose, treat, prevent, or clinically monitor dementia or any medical condition.

## 1. Environment Variables (`backend/.env`)

Copy `backend/.env.example` to `backend/.env` and configure your own local secrets (never commit or paste real credentials in documentation):

- `GEMINI_API_KEY`: Enables Gemini 2.5 Flash (`gemini-2.5-flash`) and Gemini Embedding 001 (`models/gemini-embedding-001` with `GEMINI_EMBEDDING_DIMENSIONS=768`).
- `MONGODB_URI`: MongoDB Atlas connection string (`pymongo.AsyncMongoClient`). Leave blank for explicit local in-memory development mode.
- `MONGODB_DB_NAME`: Database name (e.g., `dementiacare_ai` or `mindbridge_ai`).
- `MONGODB_VECTOR_INDEX_NAME`: `reminiscence_memory_vector_index`
- `JWT_SECRET_KEY` & `ENCRYPTION_KEY`: Strong random secrets (startup fails closed in `ENVIRONMENT=production` if `change-me` defaults remain).

Ensure the Atlas Vector Search index `reminiscence_memory_vector_index` is created on `reminiscence_memories` (see [docs/rag_pipeline.md](rag_pipeline.md)).

## 2. Running Locally

### Backend (Local Dev Port 8002)
```bash
cd "/Users/sourabhsharma/Desktop/llm project/backend"
source .venv/bin/activate
uvicorn app.main:app --reload --host 127.0.0.1 --port 8002
```

### Frontend (Port 5173)
Ensure `frontend/.env` (or `frontend/.env.example`) sets:
```env
VITE_API_BASE_URL=http://127.0.0.1:8002/api/v1
```
Then run:
```bash
cd "/Users/sourabhsharma/Desktop/llm project/frontend"
npm run dev -- --host --port 5173
```

Open `http://localhost:5173` (or `http://127.0.0.1:5173`).

## 3. Synthetic Demo Accounts (`ENVIRONMENT=development`)

- **Demo Patient Login (`/patient/login`):** Patient ID `NER101` • PIN `1234` (Patient self-registration is disabled.)
- **Demo Caregiver Login (`/caregiver/login`):** `caregiver@dementiacare.demo` • `CaregiverDemo123!`

## 4. Verification Commands

```bash
# Backend (22 tests)
backend/.venv/bin/pytest backend/tests -c backend/pyproject.toml -v

# Frontend production build + Vitest (13 tests)
cd frontend && npm run build && npm test
```
