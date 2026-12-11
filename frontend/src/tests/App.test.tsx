import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../App";
import { MemoryRouter } from "react-router-dom";
import { AuthProvider } from "../context/AuthContext";
import { LanguageProvider } from "../context/LanguageContext";
import { PatientLoginPage } from "../pages/patient/PatientLoginPage";
import { CaregiverLoginPage } from "../pages/caregiver/CaregiverLoginPage";
import { CognitiveGamesPage } from "../pages/patient/CognitiveGamesPage";
import { AICompanionPage } from "../pages/patient/AICompanionPage";
import { MemoryAssistantPage } from "../pages/patient/MemoryAssistantPage";
import { API_BASE_URL } from "../services/api";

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
    gamesApi: {
      catalog: vi.fn().mockResolvedValue([
        {
          game_type: "memory_match",
          title: "Memory Match",
          description: "Match calm cards.",
          instructions: "Flip two cards.",
          supported_difficulties: ["easy", "medium", "hard"],
        },
        {
          game_type: "word_association",
          title: "Word Association",
          description: "Connect words.",
          instructions: "Pick a related word.",
          supported_difficulties: ["easy", "medium", "hard"],
        },
      ]),
    },
    memoriesApi: {
      list: vi.fn().mockResolvedValue({
        items: [
          {
            id: "mem-demo-1",
            patient_id: "pat-demo-1",
            title: "Sample Memory: Favourite Hobby",
            description: "Synthetic demo memory: Morning tea and gardening.",
            category: "hobby",
            related_people: ["Demo Caregiver"],
            event_date: "Sample Era (Demo)",
            language: "en",
            status: "approved",
            is_verified_by_caregiver: true,
            indexing_status: "indexed",
            is_synthetic_demo: true,
            created_by: "cg-1",
            created_at: "2026-12-01T00:00:00Z",
            updated_at: "2026-12-01T00:00:00Z",
            embedding_indexed: true,
            audit_log: [],
          },
        ],
        total: 1,
      }),
    },
    conversationsApi: {
      list: vi.fn().mockResolvedValue([]),
    },
  };
});

describe("MindBridge AI Frontend Core Rendering & Navigation", () => {
  it("uses port 8002 as the centralized API base URL without port 8000", () => {
    expect(API_BASE_URL).toBe("http://127.0.0.1:8002/api/v1");
    expect(API_BASE_URL).not.toContain("8000");
  });

  it("renders MindBridge AI landing page cleanly with zero code or SVG text artifacts", async () => {
    const { container } = render(<App />);
    expect(await screen.findByRole("heading", { name: "MindBridge AI" })).toBeInTheDocument();
    expect(screen.getByText("Patient Portal")).toBeInTheDocument();
    expect(screen.getByText("Caregiver Studio")).toBeInTheDocument();
    expect(screen.getByText("Verified-Only RAG Pipeline")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Patient Login" }).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByRole("link", { name: /Caregiver Login/i }).length).toBeGreaterThanOrEqual(1);
    expect(await screen.findByText(/Local Dev Mock/i)).toBeInTheDocument();
    const visibleText = container.textContent || "";
    expect(visibleText).not.toContain("</svg>");
    expect(visibleText).not.toContain("**svg");
    expect(visibleText).not.toContain("`Pending`");
    expect(visibleText).not.toContain("Register as Patient");
  });

  it("renders Patient Login form with Patient ID and PIN labels", async () => {
    render(
      <LanguageProvider>
        <AuthProvider>
          <MemoryRouter>
            <PatientLoginPage />
          </MemoryRouter>
        </AuthProvider>
      </LanguageProvider>
    );
    expect(screen.getByText("Patient Login")).toBeInTheDocument();
    expect(screen.getByText("Enter your Patient ID and 4-digit PIN.")).toBeInTheDocument();
    expect(screen.getByText("Patient ID")).toBeInTheDocument();
    expect(screen.getByDisplayValue("NER101")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign In" })).toBeInTheDocument();
    expect(await screen.findByText(/Local Dev Mock/i)).toBeInTheDocument();
  });

  it("renders Caregiver login and switches to registration form", async () => {
    const user = userEvent.setup();
    render(
      <LanguageProvider>
        <AuthProvider>
          <MemoryRouter>
            <CaregiverLoginPage />
          </MemoryRouter>
        </AuthProvider>
      </LanguageProvider>
    );
    expect(screen.getByText("Caregiver Login")).toBeInTheDocument();
    expect(await screen.findByText(/Local Dev Mock/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Register" }));
    expect(screen.getByText("Create Caregiver Account")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Caregiver Full Name")).toBeInTheDocument();
  });

  it("renders Cognitive Games hub with difficulty levels and game cards", async () => {
    render(
      <LanguageProvider>
        <AuthProvider>
          <MemoryRouter>
            <CognitiveGamesPage />
          </MemoryRouter>
        </AuthProvider>
      </LanguageProvider>
    );
    expect(await screen.findByText("Memory Match")).toBeInTheDocument();
    expect(screen.getByText("Word Association")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "medium" })).toBeInTheDocument();
  });

  it("renders AI Memory Companion page with Live Agent Execution Trace panel", async () => {
    render(
      <LanguageProvider>
        <AuthProvider>
          <MemoryRouter>
            <AICompanionPage />
          </MemoryRouter>
        </AuthProvider>
      </LanguageProvider>
    );
    expect(await screen.findByText("AI Memory Companion")).toBeInTheDocument();
    expect(screen.getByText("Live Agent Execution Trace")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Send/i })).toBeInTheDocument();
  });

  it("displays Approved (Demo) badge on synthetic demo memories", async () => {
    render(
      <LanguageProvider>
        <AuthProvider>
          <MemoryRouter>
            <MemoryAssistantPage />
          </MemoryRouter>
        </AuthProvider>
      </LanguageProvider>
    );
    expect(await screen.findByText("Sample Memory: Favourite Hobby")).toBeInTheDocument();
    expect(screen.getByText("Approved (Demo)")).toBeInTheDocument();
  });
});
