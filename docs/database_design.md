# Database Design (MongoDB Atlas via PyMongo AsyncMongoClient)

DementiaCareAI uses PyMongo's native asynchronous API (`pymongo.AsyncMongoClient`) without deprecated `motor`. When `MONGODB_URI` is omitted in local development, `DatabaseManager` runs an explicit `InMemoryAsyncDatabase` mirroring the same collection and ObjectId semantics.

## 1. Entity Relationship Diagram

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

## 2. Collections & Key Fields

| Collection | Key Fields | Security / Indexing Notes |
|---|---|---|
| `users` | `_id`, `full_name`, `email`, `password_hash`, `role`, `preferred_language` | Unique index on `email`; `password_hash` uses Argon2id |
| `patients` | `_id`, `full_name`, `patient_code`, `pin_hash`, `age`, `region`, `interests`, `emergency_contact_phone_enc`, `comfort_notes_enc` | Unique index on `patient_code`; PIN hashed with Argon2id; contact/notes encrypted with AES-256-GCM |
| `caregiver_patient_relationships` | `_id`, `caregiver_id`, `patient_id`, `relationship_label`, `status` | Compound unique index `(caregiver_id, patient_id)` |
| `reminiscence_memories` | `_id`, `patient_id`, `title`, `description`, `category`, `related_people`, `event_date`, `language`, `status`, `is_verified_by_caregiver`, `embedding`, `embedding_metadata`, `audit_log` | Compound index `(patient_id, status, is_verified_by_caregiver)` + Atlas Vector Search index on `embedding` |
| `conversations` | `_id`, `patient_id`, `actor_id`, `title`, `language`, `messages[]`, `created_at`, `updated_at` | Index `(patient_id, updated_at)` |
| `game_sessions` | `_id`, `patient_id`, `game_type`, `difficulty`, `status`, `attempts`, `correct_matches`, `total_items`, `duration_seconds`, `encouraging_feedback`, `started_at`, `completed_at` | Index `(patient_id, started_at)` |
| `activity_reports` | `_id`, `patient_id`, `generated_by`, `period_days`, `summary`, `generated_at` | Index `(patient_id, generated_at)` |
| `reminders` | `_id`, `patient_id`, `title`, `description`, `category`, `scheduled_for`, `recurrence`, `is_active`, `created_by` | Index `(patient_id, scheduled_for)`; caregiver-only writes |
| `agent_execution_logs` | `_id`, `trace_id`, `patient_id`, `actor_id`, `conversation_id`, `detected_intent`, `selected_agent`, `tools_executed`, `retrieval_performed`, `status`, `latency_ms` | Index `(patient_id, created_at)`; sanitized (no private prompts or CoT) |
