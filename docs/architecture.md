# MindBridge AI — System Architecture

> **Non-Clinical Notice:** MindBridge AI is a cognitive engagement and lifestyle assistance platform. It does not diagnose, treat, prevent, or clinically monitor dementia or any medical condition.

## 1. High-Level Architecture

```mermaid
flowchart TB
    subgraph UI["Frontend (React + Vite + TypeScript + Tailwind v4)"]
        PUI["Patient Portal<br/>(Patient Login, AI Companion, Memories, 4 Games, Reminders, Activity, Language)"]
        CUI["Caregiver Studio<br/>(Caregiver Login, Patients, Memory Management & Approval, Reminders, Analytics)"]
    end

    subgraph API["FastAPI Backend (/api/v1)"]
        AUTH["JWT Auth + Argon2id + PIN Lockout + Rate Limiter"]
        SVC["RBAC & Domain Services<br/>(Patient Isolation, AES-256-GCM, Memory Lifecycle, Games, Reminders)"]
    end

    subgraph AG["LangGraph Multi-Agent Orchestrator"]
        SUP["Supervisor Agent"]
        CONV["Conversation Agent"]
        MEM["Memory RAG Agent"]
        GAME["Game Agent"]
        ACT["Activity Agent"]
        REM["Reminder Agent (Read-Only)"]
        SAFE["Safety / Validation Node"]
        ERR["Error Recovery Node"]
    end

    subgraph DATA["Providers & Persistence"]
        LLM["Gemini 2.5 Flash / OpenAI / Explicit Dev Mock"]
        EMB["Gemini Embedding 001 (768d) / OpenAI / Local Deterministic Fallback"]
        VEC["BaseVectorStore -> MongoAtlasVectorStore ($vectorSearch)"]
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

## 2. Database & API Summary

- Backend uses `pymongo.AsyncMongoClient` (no deprecated `motor`) with an explicit `InMemoryAsyncDatabase` fallback when `MONGODB_URI` is empty.
- All endpoints are versioned under `/api/v1/`: `/auth`, `/patients`, `/caregivers`, `/memories`, `/reminders`, `/games`, `/analytics`, `/agents`, `/conversations`, `/voice`, `/health`.
