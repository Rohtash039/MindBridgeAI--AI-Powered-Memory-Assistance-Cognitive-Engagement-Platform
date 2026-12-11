import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { AuthProvider } from "../context/AuthContext";
import { LanguageProvider } from "../context/LanguageContext";
import { LanguageSettingsPage } from "../pages/patient/LanguageSettingsPage";
import { AICompanionPage } from "../pages/patient/AICompanionPage";
import { GamePlayPage } from "../pages/patient/GamePlayPage";
import { Route, Routes } from "react-router-dom";
import { LANGUAGE_CATALOG, TRANSLATIONS } from "../utils/translations";
import { getLocalizedGameMeta, getLocalizedWordPrompts } from "../utils/gameTranslations";
import { getVoiceAvailability } from "../utils/speech";

const { mockChat } = vi.hoisted(() => ({
  mockChat: vi.fn().mockImplementation(({ language }) =>
    Promise.resolve({
      conversation_id: "conv-multi-1",
      patient_id: "pat-1",
      reply: `Reply in ${language}`,
      language,
      execution_summary: {
        trace_id: "t1",
        detected_intent: "memory_recall",
        selected_agent: "memory_rag_agent",
        tools_executed: ["search_verified_memories"],
        retrieval_performed: true,
        retrieval_metadata: {},
        grounded_sources: [],
        iterations: 1,
        status: "completed",
        latency_ms: 20,
        llm_provider: "gemini",
        llm_is_mock: false,
        llm_status: "configured",
      },
    })
  ),
}));

vi.mock("../services/api", async () => {
  const actual = await vi.importActual("../services/api");
  return {
    ...actual,
    authApi: {
      updateLanguage: vi.fn().mockResolvedValue({}),
    },
    agentsApi: {
      chat: mockChat,
    },
    conversationsApi: {
      list: vi.fn().mockResolvedValue([]),
    },
    gamesApi: {
      startSession: vi.fn().mockResolvedValue({ id: "g1" }),
      completeSession: vi.fn().mockResolvedValue({
        id: "g1",
        status: "completed",
        attempts: 3,
        correct_matches: 3,
        total_items: 3,
        duration_seconds: 15,
        encouraging_feedback: "Great!",
      }),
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
            region: "Pan-India",
            status: "implemented",
            voice_stt_supported: true,
            voice_tts_supported: true,
            provider_target: "Web Speech",
          },
          {
            code: "hi",
            name: "Hindi",
            native_name: "हिन्दी",
            region: "Pan-India",
            status: "implemented",
            voice_stt_supported: true,
            voice_tts_supported: true,
            provider_target: "Web Speech",
          },
          {
            code: "bn",
            name: "Bengali",
            native_name: "বাংলা",
            region: "NER",
            status: "implemented",
            voice_stt_supported: true,
            voice_tts_supported: true,
            provider_target: "Web Speech",
          },
        ],
        upcoming_ner_languages: [
          {
            code: "as",
            name: "Assamese",
            native_name: "অসমীয়া",
            region: "Assam",
            status: "partial_support",
            voice_stt_supported: false,
            voice_tts_supported: false,
            provider_target: "Bhashini",
          },
        ],
      }),
    },
  };
});

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
});

describe("MindBridge AI 9-Language Translation & Voice Matrix", () => {
  it("contains complete translations and game content for all 9 languages", () => {
    expect(LANGUAGE_CATALOG).toHaveLength(9);
    const enKeys = Object.keys(TRANSLATIONS.en) as Array<keyof (typeof TRANSLATIONS)["en"]>;

    for (const lang of LANGUAGE_CATALOG) {
      const pack = TRANSLATIONS[lang.code];
      expect(pack).toBeDefined();
      for (const k of enKeys) {
        expect(pack[k]?.trim().length).toBeGreaterThan(0);
      }
      for (const g of [
        "memory_match",
        "picture_recall",
        "number_sequence",
        "word_association",
      ] as const) {
        const meta = getLocalizedGameMeta(g, lang.code);
        expect(meta.title.length).toBeGreaterThan(0);
        expect(meta.instructions.length).toBeGreaterThan(0);
      }
      expect(getLocalizedWordPrompts(lang.code).length).toBe(6);
    }
  });

  it("reports honest browser voice support vs Bhashini configuration required", () => {
    Object.defineProperty(window, "speechSynthesis", {
      value: { cancel: vi.fn(), speak: vi.fn(), getVoices: () => [] },
      configurable: true,
      writable: true,
    });
    expect(getVoiceAvailability("en").ttsSupported).toBe(true);
    expect(getVoiceAvailability("en").requiresExternalProvider).toBe(false);
    expect(getVoiceAvailability("hi").ttsSupported).toBe(true);
    expect(getVoiceAvailability("bn").ttsSupported).toBe(true);
    for (const code of ["as", "mni", "brx", "kha", "grt", "lus"] as const) {
      const info = getVoiceAvailability(code, false);
      expect(info.ttsSupported).toBe(false);
      expect(info.requiresExternalProvider).toBe(true);
    }
  });

  it("switches across regional languages, persists localStorage & passes code to AI Companion", async () => {
    const user = userEvent.setup();
    render(
      <LanguageProvider>
        <AuthProvider>
          <MemoryRouter>
            <LanguageSettingsPage />
          </MemoryRouter>
        </AuthProvider>
      </LanguageProvider>
    );

    await user.click(await screen.findByRole("button", { name: /অসমীয়া/ }));
    expect(localStorage.getItem("dc_lang")).toBe("as");
    expect(document.documentElement.lang).toBe("as");
    expect(screen.getAllByText(/Assamese/i).length).toBeGreaterThanOrEqual(1);

    // Switch to Meiteilon & test Voice fallback notice
    await user.click(screen.getByRole("button", { name: /ꯃꯩꯇꯩꯂꯣꯟ/ }));
    expect(localStorage.getItem("dc_lang")).toBe("mni");
    await user.click(screen.getByRole("button", { name: /খোল্লাউ চাংয়েং/ }));
    expect(await screen.findByText(/Bhashini \/ AI4Bharat/)).toBeInTheDocument();
  });

  it("passes selected regional language to AICompanionPage and renders localized Word Association", async () => {
    const user = userEvent.setup();
    localStorage.setItem("dc_lang", "bn");

    const { unmount } = render(
      <LanguageProvider>
        <AuthProvider>
          <MemoryRouter>
            <AICompanionPage />
          </MemoryRouter>
        </AuthProvider>
      </LanguageProvider>
    );

    expect(screen.getByText("AI স্মৃতি সঙ্গী")).toBeInTheDocument();
    await user.type(
      screen.getByLabelText(TRANSLATIONS.bn.typePlaceholder),
      "আমার প্রিয় শখ কী ছিল?"
    );
    await user.click(screen.getByRole("button", { name: TRANSLATIONS.bn.sendMessage }));
    await waitFor(() => expect(mockChat).toHaveBeenCalledTimes(1));
    expect(mockChat.mock.calls[0][0].language).toBe("bn");
    unmount();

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
    expect(await screen.findByText(/শব্দ সংযোগ/)).toBeInTheDocument();
  });
});
