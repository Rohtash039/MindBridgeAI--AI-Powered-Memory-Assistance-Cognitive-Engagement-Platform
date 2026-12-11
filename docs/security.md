# MindBridge AI — Security & Privacy Architecture

1. **Role-Based Access Control (RBAC):** Separate authentication flows and JWT roles for `patient` (Patient ID + PIN) and `caregiver` (email + password).
2. **Password & PIN Hashing:** Argon2id (`argon2-cffi`) for all stored passwords and patient PINs.
3. **Brute-Force & API Rate Limiting:** `PinLockoutManager` enforces temporary lockout after repeated failed PIN attempts (`429 RATE_LIMITED`); `SlidingWindowRateLimiter` throttles API requests.
4. **Field-Level Encryption:** `FieldEncryptor` (AES-256-GCM) encrypts sensitive fields (`emergency_contact_phone_enc`, `comfort_notes_enc`) at rest.
5. **Server-Side Patient Ownership:** `resolve_authorized_patient_id()` verifies patient identity or active `caregiver_patient_relationships` records on every request and tool execution.
6. **RAG Authorization Gate:** Both database pre-filters (`$vectorSearch` / query filter) and post-filters enforce `patient_id`, `status == "approved"`, and `is_verified_by_caregiver == True`.
7. **Read-Only AI Reminder Tools:** `get_upcoming_reminders` and `get_reminder_details` are strictly read-only; AI agents refuse reminder or medication mutation requests.
8. **Safe Logging:** `agent_execution_logs` and retrieval logs never store API keys, raw user messages, or private memory content.
