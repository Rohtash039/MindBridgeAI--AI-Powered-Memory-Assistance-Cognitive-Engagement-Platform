export type UserRole = "caregiver" | "patient";
export type SupportedLanguage =
  | "en"
  | "hi"
  | "as"
  | "bn"
  | "mni"
  | "brx"
  | "kha"
  | "grt"
  | "lus";
export type GameType = "memory_match" | "picture_recall" | "number_sequence" | "word_association";
export type DifficultyLevel = "easy" | "medium" | "hard";

export interface AuthUser {
  id: string;
  role: UserRole;
  full_name: string;
  email?: string | null;
  patient_code?: string | null;
  patient_id?: string | null;
  preferred_language: string;
  is_synthetic_demo?: boolean;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  expires_in_minutes: number;
  user: AuthUser;
}

export interface Patient {
  id: string;
  full_name: string;
  patient_code: string;
  age: number;
  preferred_language: string;
  region: string;
  interests: string[];
  emergency_contact_phone?: string | null;
  comfort_notes?: string | null;
  is_synthetic_demo?: boolean;
  created_at: string;
  updated_at: string;
}

export interface MemoryAuditEntry {
  action: string;
  actor_id: string;
  timestamp: string;
  note?: string | null;
}

export interface MemoryItem {
  id: string;
  patient_id: string;
  title: string;
  description: string;
  category: string;
  related_people: string[];
  event_date?: string | null;
  language: string;
  status: "pending" | "approved" | "rejected";
  is_verified_by_caregiver: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
  embedding_indexed: boolean;
  indexing_status?: "not_indexed" | "indexed" | "indexing_failed";
  indexing_error?: string | null;
  chunk_count?: number;
  is_synthetic_demo?: boolean;
  audit_log: MemoryAuditEntry[];
}

export interface ReminderItem {
  id: string;
  patient_id: string;
  title: string;
  description: string;
  category: string;
  scheduled_for: string;
  recurrence: string;
  is_active: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface GameCatalogItem {
  game_type: GameType;
  title: string;
  description: string;
  instructions: string;
  supported_difficulties: DifficultyLevel[];
}

export interface GameSession {
  id: string;
  patient_id: string;
  game_type: GameType;
  difficulty: DifficultyLevel;
  status: "in_progress" | "completed" | "interrupted";
  attempts: number;
  correct_matches: number;
  total_items: number;
  duration_seconds: number;
  encouraging_feedback: string;
  started_at: string;
  completed_at?: string | null;
}

export interface ActivitySummary {
  patient_id: string;
  period_days: number;
  total_sessions: number;
  completed_sessions: number;
  interrupted_sessions: number;
  completion_rate: number;
  total_duration_minutes: number;
  average_duration_seconds: number;
  most_played_game?: string | null;
  game_breakdown: Array<{
    game_type: string;
    sessions: number;
    completed: number;
    avg_duration_seconds: number;
  }>;
  daily_series: Array<{
    date: string;
    sessions: number;
    minutes: number;
  }>;
  non_clinical_notice: string;
}

export interface GroundedMemorySource {
  memory_id: string;
  title: string;
  category: string;
  score: number;
  event_date?: string | null;
  is_synthetic_demo?: boolean;
}

export interface AgentExecutionSummary {
  trace_id: string;
  detected_intent: string;
  selected_agent: string;
  tools_executed: string[];
  pipeline_steps?: string[];
  safety_passed?: boolean;
  retrieval_performed: boolean;
  retrieval_metadata: Record<string, unknown>;
  grounded_sources: GroundedMemorySource[];
  iterations: number;
  status: string;
  latency_ms: number;
  llm_provider: string;
  llm_is_mock: boolean;
  llm_status: string;
}

export interface AgentChatResponse {
  conversation_id: string;
  patient_id: string;
  reply: string;
  language: string;
  execution_summary: AgentExecutionSummary;
}

export interface ConversationItem {
  id: string;
  patient_id: string;
  title: string;
  language: string;
  messages: Array<{
    role: string;
    content: string;
    timestamp: string;
    agent_name?: string | null;
    detected_intent?: string | null;
  }>;
  created_at: string;
  updated_at: string;
}

export interface AgentEvaluationReport {
  total_cases: number;
  routing_accuracy_pct: number;
  intent_accuracy_pct: number;
  tool_success_rate_pct: number;
  unauthorized_prevention_pct: number;
  hallucination_resistance_pct: number;
  avg_latency_ms: number;
  llm_provider: string;
  llm_is_mock: boolean;
  cases: Array<{
    case_id: string;
    category: string;
    prompt: string;
    expected_agent: string;
    actual_agent: string;
    routing_correct: boolean;
    tool_executed: boolean;
    retrieval_correct: boolean;
    unauthorized_blocked: boolean;
    hallucination_avoided: boolean;
    latency_ms: number;
    baseline_comparison_note: string;
  }>;
}

export interface LanguageSupportInfo {
  code: string;
  name: string;
  native_name: string;
  region: string;
  status: "implemented" | "partial_support" | "planned_integration";
  status_label?: string;
  ui_supported?: boolean;
  ai_supported?: boolean;
  rag_supported?: boolean;
  voice_stt_supported: boolean;
  voice_tts_supported: boolean;
  translation_provider_ready?: boolean;
  speech_locale?: string;
  provider_target: string;
}

export interface VoiceStatus {
  browser_speech_recommended: boolean;
  bhashini_configured: boolean;
  ai4bharat_configured: boolean;
  implemented_languages: LanguageSupportInfo[];
  upcoming_ner_languages: LanguageSupportInfo[];
}

export interface HealthStatus {
  status: string;
  app_name: string;
  environment: string;
  database_mode: string;
  vector_store: {
    backend: string;
    atlas_vector_search_active: boolean;
    mode: string;
    embedding_provider: string;
    embedding_configured: boolean;
  };
  llm_provider: {
    requested_provider: string;
    configured: boolean;
    effective_provider: string;
    model: string;
    status: string;
  };
  disclaimer: string;
}
