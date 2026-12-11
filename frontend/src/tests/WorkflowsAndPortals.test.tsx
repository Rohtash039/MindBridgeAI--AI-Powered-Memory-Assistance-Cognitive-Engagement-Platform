import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AppRoutes } from "../App";
import { AuthProvider } from "../context/AuthContext";
import { LanguageProvider } from "../context/LanguageContext";
import { MemoryAssistantPage } from "../pages/patient/MemoryAssistantPage";
import { GamePlayPage } from "../pages/patient/GamePlayPage";
import { LanguageSettingsPage } from "../pages/patient/LanguageSettingsPage";
import { PatientManagementPage } from "../pages/caregiver/PatientManagementPage";
import { ReminderManagementPage } from "../pages/caregiver/ReminderManagementPage";
import { ActivityAnalyticsPage } from "../pages/caregiver/ActivityAnalyticsPage";

const {
  mockCreateMemory,
  mockStartSession,
  mockCompleteSession,
  mockUpdatePatient,
  mockDeleteReminder,
} = vi.hoisted(() => ({
  mockCreateMemory: vi.fn().mockResolvedValue({
    id: "mem-new-1",
    patient_id: "pat-1",
    title: "Evening River Walk",
    description: "Gentle walk along the river bank.",
    category: "family",
    related_people: [],
    event_date: null,
    language: "en",
    status: "pending",
    is_verified_by_caregiver: false,
    indexing_status: "not_indexed",
    embedding_indexed: false,
    created_by: "pat-1",
    created_at: "2026-12-03T10:00:00Z",
    updated_at: "2026-12-03T10:00:00Z",
    audit_log: [],
  }),
  mockStartSession: vi.fn().mockResolvedValue({
    id: "sess-1",
    patient_id: "pat-1",
    game_type: "word_association",
    difficulty: "easy",
    status: "in_progress",
    attempts: 0,
    correct_matches: 0,
    total_items: 3,
    duration_seconds: 0,
    encouraging_feedback: "",
    started_at: "2026-12-03T10:00:00Z",
  }),
  mockCompleteSession: vi.fn().mockImplementation((_id, payload) =>
    Promise.resolve({
      id: "sess-1",
      patient_id: "pat-1",
      game_type: "word_association",
      difficulty: "easy",
      status: payload.interrupted ? "interrupted" : "completed",
      attempts: payload.attempts,
      correct_matches: payload.correct_matches,
      total_items: payload.total_items,
      duration_seconds: payload.duration_seconds,
      encouraging_feedback: "Great cognitive engagement today!",
      started_at: "2026-12-03T10:00:00Z",
    })
  ),
  mockUpdatePatient: vi.fn().mockResolvedValue({
    id: "pat-1",
    patient_code: "NER101",
    full_name: "Demo Patient Updated",
    age: 74,
    preferred_language: "hi",
    region: "Assam (NER)",
    interests: ["Gardening"],
    created_at: "2026-12-01T00:00:00Z",
    updated_at: "2026-12-03T00:00:00Z",
  }),
  mockDeleteReminder: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("../services/api", async () => {
  const actual = await vi.importActual("../services/api");
  return {
    ...actual,
    healthApi: {
      getHealth: vi.fn().mockResolvedValue({
        status: "ok",
        app_name: "MindBridge AI",
        environment: "test",
        database_mode: "local_dev_in_memory",
        vector_store: {
          backend: "MongoAtlasVectorStore",
          atlas_vector_search_active: false,
          mode: "local_dev_cosine_fallback",
          embedding_provider: "local_deterministic_dev",
          embedding_configured: false,
        },
        llm_provider: {
          requested_provider: "gemini",
          configured: false,
          effective_provider: "mock_dev_fallback",
          model: "local-mock-dev",
          status: "provider-not-configured",
        },
        disclaimer: "Non-clinical platform.",
      }),
    },
    memoriesApi: {
      list: vi.fn().mockImplementation(({ status }) =>
        Promise.resolve({
          items:
            status === "pending"
              ? [
                  {
                    id: "mem-pend-1",
                    patient_id: "pat-1",
                    title: "Submitted Morning Walk",
                    description: "Awaiting caregiver check.",
                    category: "family",
                    related_people: [],
                    event_date: null,
                    language: "en",
                    status: "pending",
                    is_verified_by_caregiver: false,
                    indexing_status: "not_indexed",
                    created_by: "pat-1",
                    created_at: "2026-12-01T00:00:00Z",
                    updated_at: "2026-12-01T00:00:00Z",
                    embedding_indexed: false,
                    audit_log: [],
                  },
                ]
              : [],
          total: status === "pending" ? 1 : 0,
        })
      ),
      create: mockCreateMemory,
    },
    gamesApi: {
      startSession: mockStartSession,
      completeSession: mockCompleteSession,
      catalog: vi.fn().mockResolvedValue([]),
      listSessions: vi.fn().mockResolvedValue([]),
    },
    voiceApi: {
      status: vi.fn().mockResolvedValue({
        browser_speech_recommended: true,
        bhashini_configured: false,
        ai4bharat_configured: false,
        implemented_languages: [
          {
            code: "en",
            name: "English",
            native_name: "English",
            region: "Pan-India / NER",
            status: "implemented",
            voice_stt_supported: true,
            voice_tts_supported: true,
            provider_target: "UI + Web Speech",
          },
        ],
        upcoming_ner_languages: [
          {
            code: "as",
            name: "Assamese",
            native_name: "অসমীয়া",
            region: "Assam (NER)",
            status: "planned_integration",
            voice_stt_supported: false,
            voice_tts_supported: false,
            provider_target: "Bhashini / AI4Bharat",
          },
        ],
      }),
    },
    patientsApi: {
      list: vi.fn().mockResolvedValue([
        {
          id: "pat-1",
          patient_code: "NER101",
          full_name: "Demo Patient",
          age: 74,
          preferred_language: "en",
          region: "Assam (NER)",
          interests: ["Gardening"],
          is_synthetic_demo: true,
          created_at: "2026-12-01T00:00:00Z",
          updated_at: "2026-12-01T00:00:00Z",
        },
      ]),
      create: vi.fn().mockResolvedValue({}),
      update: mockUpdatePatient,
    },
    remindersApi: {
      list: vi.fn().mockResolvedValue([
        {
          id: "rem-1",
          patient_id: "pat-1",
          title: "Morning Tea Reminder",
          description: "Warm herbal tea.",
          category: "daily_routine",
          scheduled_for: "2026-12-04T09:00",
          recurrence: "daily",
          is_active: true,
          created_by: "cg-1",
          created_at: "2026-12-01T00:00:00Z",
        },
      ]),
      create: vi.fn().mockResolvedValue({}),
      update: vi.fn().mockResolvedValue({}),
      delete: mockDeleteReminder,
    },
    analyticsApi: {
      summary: vi.fn().mockResolvedValue({
        patient_id: "pat-1",
        period_days: 14,
        total_sessions: 3,
        completed_sessions: 2,
        interrupted_sessions: 1,
        completion_rate: 66.7,
        total_duration_minutes: 6.0,
        average_duration_seconds: 120.0,
        most_played_game: "memory_match",
        game_breakdown: [
          {
            game_type: "memory_match",
            sessions: 3,
            completed: 2,
            avg_duration_seconds: 120,
          },
        ],
        daily_series: [{ date: "2026-12-03", sessions: 3, minutes: 6 }],
        non_clinical_notice: "Non-clinical engagement summary only.",
      }),
    },
    agentsApi: {
      evaluate: vi.fn().mockResolvedValue({
        total_cases: 6,
        routing_accuracy_pct: 100,
        intent_accuracy_pct: 100,
        tool_success_rate_pct: 100,
        unauthorized_prevention_pct: 100,
        hallucination_resistance_pct: 100,
        avg_latency_ms: 42,
        llm_provider: "gemini",
        llm_is_mock: false,
        cases: [],
      }),
    },
  };
});

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
});

describe("MindBridge AI Complete Workflows & Safety", () => {
  it("redirects unauthenticated users from protected patient/caregiver routes", () => {
    render(
      <LanguageProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={["/patient/dashboard"]}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </LanguageProvider>
    );
    expect(screen.getByText("Patient Login")).toBeInTheDocument();
  });

  it("allows patient to submit a memory to Pending queue cleanly", async () => {
    const user = userEvent.setup();
    localStorage.setItem("dc_token", "demo-token");
    localStorage.setItem(
      "dc_user",
      JSON.stringify({
        id: "pat-1",
        role: "patient",
        full_name: "Demo Patient",
        patient_id: "pat-1",
        patient_code: "NER101",
        preferred_language: "en",
      })
    );

    render(
      <LanguageProvider>
        <AuthProvider>
          <MemoryRouter>
            <MemoryAssistantPage />
          </MemoryRouter>
        </AuthProvider>
      </LanguageProvider>
    );

    expect(await screen.findByText("Submitted Morning Walk")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Share a Memory/i }));
    await user.type(screen.getByLabelText("Memory Title"), "Evening River Walk");
    await user.type(
      screen.getByLabelText("Your Memory Story"),
      "Gentle walk along the river bank."
    );
    await user.click(
      screen.getByRole("button", { name: /Submit for Caregiver Approval/i })
    );

    await waitFor(() => expect(mockCreateMemory).toHaveBeenCalledTimes(1));
    expect(
      await screen.findByText(/Pending status and sent to your caregiver/i)
    ).toBeInTheDocument();
  });

  it("supports custom words and completion persistence in Word Association game", async () => {
    const user = userEvent.setup();
    render(
      <LanguageProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={["/patient/games/word_association?difficulty=easy"]}>
            <Routes>
              <Route path="/patient/games/:gameType" element={<GamePlayPage />} />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </LanguageProvider>
    );

    expect(await screen.findByText(/Word Association/i)).toBeInTheDocument();
    for (let i = 0; i < 3; i++) {
      const input = screen.getByLabelText("Custom related word");
      await user.clear(input);
      await user.type(input, "Sunshine");
      await user.click(screen.getByRole("button", { name: /Use My Word/i }));
    }

    await waitFor(() => expect(mockCompleteSession).toHaveBeenCalledTimes(1));
    expect(mockCompleteSession.mock.calls[0][1].correct_matches).toBe(3);
    expect(await screen.findByText("Lovely Effort!")).toBeInTheDocument();
  });

  it("renders Memory Match, Picture Recall, Number Sequence, and Pause flow", async () => {
    const user = userEvent.setup();
    for (const game of ["memory_match", "picture_recall", "number_sequence"]) {
      const { unmount } = render(
        <LanguageProvider>
          <AuthProvider>
            <MemoryRouter initialEntries={[`/patient/games/${game}?difficulty=easy`]}>
              <Routes>
                <Route path="/patient/games/:gameType" element={<GamePlayPage />} />
              </Routes>
            </MemoryRouter>
          </AuthProvider>
        </LanguageProvider>
      );
      expect(await screen.findByText(/Back to Games/i)).toBeInTheDocument();
      unmount();
    }

    render(
      <LanguageProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={["/patient/games/memory_match?difficulty=easy"]}>
            <Routes>
              <Route path="/patient/games/:gameType" element={<GamePlayPage />} />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </LanguageProvider>
    );
    await user.click(screen.getByRole("button", { name: /Pause & Save for Later/i }));
    await waitFor(() => expect(mockCompleteSession).toHaveBeenCalled());
    expect(await screen.findByText("Session Saved Safely")).toBeInTheDocument();
  });

  it("switches all 9 languages live and shows honest status matrix for NER", async () => {
    const user = userEvent.setup();
    localStorage.setItem("dc_token", "demo-token");
    localStorage.setItem(
      "dc_user",
      JSON.stringify({
        id: "pat-1",
        role: "patient",
        full_name: "Demo Patient",
        patient_code: "NER101",
        preferred_language: "en",
      })
    );

    render(
      <LanguageProvider>
        <AuthProvider>
          <MemoryRouter>
            <LanguageSettingsPage />
          </MemoryRouter>
        </AuthProvider>
      </LanguageProvider>
    );

    expect((await screen.findAllByText(/Assamese/i)).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("Partial Support").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("Configuration Required").length).toBeGreaterThanOrEqual(1);

    await user.click(screen.getByRole("button", { name: /हिन्दी/ }));
    expect(localStorage.getItem("dc_lang")).toBe("hi");
    expect(await screen.findByText("मेरी प्रोफ़ाइल विवरण")).toBeInTheDocument();
  });

  it("renders Caregiver Patient Edit/PIN reset, Reminder Delete confirmation, and Analytics", async () => {
    const user = userEvent.setup();
    const { unmount: unmountPatients } = render(
      <LanguageProvider>
        <AuthProvider>
          <MemoryRouter>
            <PatientManagementPage />
          </MemoryRouter>
        </AuthProvider>
      </LanguageProvider>
    );

    expect(await screen.findByText("Demo Patient")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Edit Demo Patient/i }));
    await user.type(screen.getByLabelText("Reset PIN"), "4321");
    await user.click(screen.getByRole("button", { name: "Save Changes" }));
    await waitFor(() => expect(mockUpdatePatient).toHaveBeenCalledTimes(1));
    unmountPatients();

    const { unmount: unmountReminders } = render(
      <LanguageProvider>
        <AuthProvider>
          <MemoryRouter>
            <ReminderManagementPage />
          </MemoryRouter>
        </AuthProvider>
      </LanguageProvider>
    );
    expect(await screen.findByText("Morning Tea Reminder")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Delete reminder" }));
    expect(await screen.findByText("Delete Reminder?")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(mockDeleteReminder).toHaveBeenCalledWith("rem-1"));
    unmountReminders();

    render(
      <LanguageProvider>
        <AuthProvider>
          <MemoryRouter>
            <ActivityAnalyticsPage />
          </MemoryRouter>
        </AuthProvider>
      </LanguageProvider>
    );
    expect(await screen.findByText("66.7%")).toBeInTheDocument();
    expect(screen.getByText(/Daily Activity Trend/i)).toBeInTheDocument();
  });
});
