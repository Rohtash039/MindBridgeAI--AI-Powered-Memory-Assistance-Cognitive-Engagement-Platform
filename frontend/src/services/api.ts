import axios from "axios";
import type {
  ActivitySummary,
  AgentChatResponse,
  AgentEvaluationReport,
  ConversationItem,
  DifficultyLevel,
  GameCatalogItem,
  GameSession,
  GameType,
  HealthStatus,
  MemoryItem,
  Patient,
  ReminderItem,
  TokenResponse,
  VoiceStatus,
} from "../types";

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8002/api/v1";

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
});

api.interceptors.request.use((config) => {
  const token =
    typeof localStorage?.getItem === "function"
      ? localStorage.getItem("dc_token")
      : null;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const url = String(error?.config?.url || "");
    const isAuthAttempt = url.includes("/auth/login") || url.includes("/auth/register");
    if (status === 401 && !isAuthAttempt) {
      if (typeof localStorage?.removeItem === "function") {
        localStorage.removeItem("dc_token");
        localStorage.removeItem("dc_user");
      }
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("mindbridge:auth-expired"));
      }
    }
    return Promise.reject(error);
  }
);

export const authApi = {
  registerCaregiver: (payload: {
    full_name: string;
    email: string;
    password: string;
    preferred_language?: string;
  }) => api.post<TokenResponse>("/auth/register-caregiver", payload).then((r) => r.data),

  loginCaregiver: (payload: { email: string; password: string }) =>
    api.post<TokenResponse>("/auth/login-caregiver", payload).then((r) => r.data),

  loginPatient: (payload: { patient_code: string; pin: string }) =>
    api.post<TokenResponse>("/auth/login-patient", payload).then((r) => r.data),

  updateLanguage: (preferred_language: string) =>
    api
      .patch("/auth/me/language", { preferred_language })
      .then((r) => r.data),
};

export const healthApi = {
  getHealth: () => api.get<HealthStatus>("/health").then((r) => r.data),
};

export const patientsApi = {
  list: () => api.get<Patient[]>("/patients").then((r) => r.data),
  create: (payload: Record<string, unknown>) =>
    api.post<Patient>("/patients", payload).then((r) => r.data),
  update: (id: string, payload: Record<string, unknown>) =>
    api.patch<Patient>(`/patients/${id}`, payload).then((r) => r.data),
};

export const caregiversApi = {
  dashboardOverview: (patientId?: string) =>
    api
      .get("/caregivers/dashboard-overview", {
        params: patientId ? { patient_id: patientId } : undefined,
      })
      .then((r) => r.data),
};

export const memoriesApi = {
  list: (params: { patient_id?: string; status?: string; page?: number; page_size?: number }) =>
    api
      .get<{ items: MemoryItem[]; total: number }>("/memories", { params })
      .then((r) => r.data),
  create: (payload: Record<string, unknown>) =>
    api.post<MemoryItem>("/memories", payload).then((r) => r.data),
  update: (id: string, payload: Record<string, unknown>) =>
    api.patch<MemoryItem>(`/memories/${id}`, payload).then((r) => r.data),
  review: (id: string, decision: "approved" | "rejected", review_note?: string) =>
    api
      .post<MemoryItem>(`/memories/${id}/review`, { decision, review_note })
      .then((r) => r.data),
  delete: (id: string) => api.delete(`/memories/${id}`),
};

export const remindersApi = {
  list: (patientId?: string) =>
    api
      .get<ReminderItem[]>("/reminders", {
        params: patientId ? { patient_id: patientId } : undefined,
      })
      .then((r) => r.data),
  create: (payload: Record<string, unknown>) =>
    api.post<ReminderItem>("/reminders", payload).then((r) => r.data),
  update: (id: string, payload: Record<string, unknown>) =>
    api.patch<ReminderItem>(`/reminders/${id}`, payload).then((r) => r.data),
  delete: (id: string) => api.delete(`/reminders/${id}`),
};

export const gamesApi = {
  catalog: () => api.get<GameCatalogItem[]>("/games/catalog").then((r) => r.data),
  startSession: (payload: {
    patient_id?: string;
    game_type: GameType;
    difficulty: DifficultyLevel;
  }) => api.post<GameSession>("/games/sessions", payload).then((r) => r.data),
  completeSession: (
    sessionId: string,
    payload: {
      completed: boolean;
      interrupted: boolean;
      attempts: number;
      correct_matches: number;
      total_items: number;
      duration_seconds: number;
    }
  ) =>
    api
      .post<GameSession>(`/games/sessions/${sessionId}/complete`, payload)
      .then((r) => r.data),
  listSessions: (patientId?: string) =>
    api
      .get<GameSession[]>("/games/sessions", {
        params: patientId ? { patient_id: patientId } : undefined,
      })
      .then((r) => r.data),
};

export const analyticsApi = {
  summary: (patientId?: string, periodDays = 7) =>
    api
      .get<ActivitySummary>("/analytics/summary", {
        params: { patient_id: patientId, period_days: periodDays },
      })
      .then((r) => r.data),
};

export const agentsApi = {
  chat: (payload: {
    message: string;
    patient_id?: string;
    conversation_id?: string;
    language?: string;
  }) => api.post<AgentChatResponse>("/agents/chat", payload).then((r) => r.data),
  logs: (patientId?: string) =>
    api
      .get("/agents/logs", {
        params: patientId ? { patient_id: patientId } : undefined,
      })
      .then((r) => r.data),
  evaluate: (patientId?: string) =>
    api
      .post<AgentEvaluationReport>("/agents/evaluate", null, {
        params: patientId ? { patient_id: patientId } : undefined,
      })
      .then((r) => r.data),
  status: () => api.get("/agents/status").then((r) => r.data),
};

export const conversationsApi = {
  list: (patientId?: string) =>
    api
      .get<ConversationItem[]>("/conversations", {
        params: patientId ? { patient_id: patientId } : undefined,
      })
      .then((r) => r.data),
};

export const voiceApi = {
  status: () => api.get<VoiceStatus>("/voice/status").then((r) => r.data),
  translate: (payload: { text: string; source_lang: string; target_lang: string }) =>
    api.post("/voice/translate", payload).then((r) => r.data),
};
