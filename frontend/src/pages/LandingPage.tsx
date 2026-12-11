import React from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Bot,
  Brain,
  CheckCircle2,
  Database,
  Gamepad2,
  HeartHandshake,
  Lock,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { NonClinicalBanner } from "../components/NonClinicalBanner";

export const LandingPage: React.FC = () => {
  return (
    <div className="min-h-screen flex flex-col bg-[#f4f8fc] text-slate-900">
      <NonClinicalBanner />

      <header className="bg-white/95 backdrop-blur border-b border-sky-100 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#0f2537] text-teal-300 flex items-center justify-center font-extrabold text-lg shadow-sm">
              MB
            </div>
            <div>
              <div className="font-extrabold text-lg text-[#0f2537] leading-tight">
                MindBridge AI
              </div>
              <div className="text-xs text-slate-500 font-medium">
                Memory Assistance &amp; Cognitive Engagement
              </div>
            </div>
          </div>

          <nav className="flex items-center gap-3">
            <Link
              to="/patient/login"
              className="px-4 py-2 rounded-xl border border-teal-700 text-teal-800 font-semibold text-sm hover:bg-teal-50"
            >
              Patient Login
            </Link>
            <Link
              to="/caregiver/login"
              className="px-4 py-2 rounded-xl bg-[#0f2537] text-white font-semibold text-sm hover:bg-slate-800 shadow-xs"
            >
              Caregiver Login
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="bg-white border-b border-sky-100">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 py-14 sm:py-20 grid lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-sky-50 border border-sky-200 text-sky-900 text-xs font-bold uppercase tracking-wide">
                <Sparkles className="w-4 h-4 text-teal-700 shrink-0" />
                <span>LangGraph Multi-Agent AI • Verified RAG • NER Cultural Focus</span>
              </div>

              <div className="space-y-3">
                <h1 className="text-4xl sm:text-5xl font-extrabold text-[#0f2537] tracking-tight leading-[1.12]">
                  MindBridge AI
                </h1>
                <p className="text-xl sm:text-2xl font-semibold text-teal-800">
                  AI-Powered Memory Assistance &amp; Cognitive Engagement Platform
                </p>
              </div>

              <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
                Helping elderly users stay connected to caregiver-approved family memories, gentle
                cognitive games, and daily reminders through a grounded multi-agent architecture
                designed with North Eastern Region (NER) cultural and linguistic considerations.
              </p>

              <div className="flex flex-wrap gap-4 pt-2">
                <Link
                  to="/patient/login"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-teal-700 text-white font-bold text-base hover:bg-teal-800 shadow-sm"
                >
                  <span>Patient Login</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/caregiver/login"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-[#0f2537] text-white font-bold text-base hover:bg-slate-800 shadow-sm"
                >
                  <span>Caregiver Login &amp; Registration</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5 grid sm:grid-cols-2 lg:grid-cols-1 gap-5">
              <div className="rounded-3xl bg-[#f4f8fc] border border-sky-200 p-6 space-y-3.5 hover:border-teal-400">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-lg text-[#0f2537] flex items-center gap-2">
                    <HeartHandshake className="w-5 h-5 text-teal-700 shrink-0" />
                    <span>Patient Portal</span>
                  </span>
                  <span className="text-xs px-2.5 py-1 rounded-full bg-teal-100 text-teal-900 font-bold">
                    Caregiver-Provisioned PIN
                  </span>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Accessible large-text companion chat, approved memory recall, 4 interactive
                  cognitive games, and read-only daily reminders.
                </p>
                <div className="rounded-xl bg-white border border-sky-100 px-3.5 py-2.5 text-xs text-slate-700 flex flex-wrap items-center justify-between gap-2">
                  <span>
                    <strong>Demo Patient ID:</strong>{" "}
                    <span className="font-mono font-bold text-teal-900">NER101</span> •{" "}
                    <strong>PIN:</strong>{" "}
                    <span className="font-mono font-bold text-teal-900">1234</span>
                  </span>
                  <Link
                    to="/patient/login"
                    className="font-bold text-teal-800 hover:underline"
                  >
                    Open Login
                  </Link>
                </div>
              </div>

              <div className="rounded-3xl bg-[#f4f8fc] border border-sky-200 p-6 space-y-3.5 hover:border-sky-400">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-lg text-[#0f2537] flex items-center gap-2">
                    <UserCheck className="w-5 h-5 text-sky-700 shrink-0" />
                    <span>Caregiver Studio</span>
                  </span>
                  <span className="text-xs px-2.5 py-1 rounded-full bg-sky-100 text-sky-900 font-bold">
                    Login &amp; Registration
                  </span>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Provision patient profiles, approve memories before vector indexing, manage
                  reminders, and track non-clinical engagement analytics.
                </p>
                <div className="rounded-xl bg-white border border-sky-100 px-3.5 py-2.5 text-xs text-slate-700 flex flex-wrap items-center justify-between gap-2">
                  <span>
                    <strong>Demo Caregiver:</strong>{" "}
                    <span className="font-mono font-bold text-[#0f2537]">
                      caregiver@dementiacare.demo
                    </span>{" "}
                    •{" "}
                    <span className="font-mono font-bold text-[#0f2537]">
                      CaregiverDemo123!
                    </span>
                  </span>
                  <Link
                    to="/caregiver/login"
                    className="font-bold text-sky-800 hover:underline"
                  >
                    Open Studio
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* AI Memory Assistance & RAG Technology */}
        <section className="max-w-7xl mx-auto px-4 sm:px-8 py-14 space-y-8">
          <div className="max-w-2xl space-y-2">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0f2537]">
              Grounded RAG &amp; Multi-Agent Architecture
            </h2>
            <p className="text-slate-600">
              Every personal memory response is verified through database pre-filtering and
              multi-agent safety checks before reaching the user.
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <div className="rounded-3xl bg-white border border-sky-100 p-7 shadow-sm space-y-4">
              <div className="w-11 h-11 rounded-2xl bg-teal-50 border border-teal-200 flex items-center justify-center">
                <Database className="w-6 h-6 text-teal-700" />
              </div>
              <h3 className="text-xl font-bold text-[#0f2537]">
                Verified-Only RAG Pipeline
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Approved memories undergo text normalization, overlapping chunking, and embedding via
                Gemini Embedding 001. Retrieval enforces database-level pre-filters for patient
                ownership, approved status, and caregiver verification before LLM synthesis.
              </p>
              <div className="flex flex-wrap items-center gap-1.5 text-xs pt-1">
                {[
                  "Normalize",
                  "Chunk",
                  "Embed (001)",
                  "Pre-Filtered Vector Search",
                  "Grounded LLM",
                ].map((s, i, arr) => (
                  <React.Fragment key={s}>
                    <span className="px-2.5 py-1 rounded-lg bg-sky-50 text-sky-900 font-semibold border border-sky-200">
                      {s}
                    </span>
                    {i < arr.length - 1 && (
                      <ArrowRight className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                    )}
                  </React.Fragment>
                ))}
              </div>
            </div>

            <div className="rounded-3xl bg-white border border-sky-100 p-7 shadow-sm space-y-4">
              <div className="w-11 h-11 rounded-2xl bg-sky-50 border border-sky-200 flex items-center justify-center">
                <Bot className="w-6 h-6 text-sky-700" />
              </div>
              <h3 className="text-xl font-bold text-[#0f2537]">
                LangGraph Supervisor &amp; Safety Validation
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                A Supervisor agent classifies intent and routes across specialized Conversation,
                Memory RAG, Game, Activity, and read-only Reminder agents, followed by a dedicated
                Safety Validation node.
              </p>
              <div className="flex flex-wrap gap-2 text-xs">
                {[
                  "Supervisor Agent",
                  "Memory RAG Agent",
                  "Conversation Agent",
                  "Game Agent",
                  "Activity Agent",
                  "Reminder Agent",
                  "Safety Node",
                ].map((a) => (
                  <span
                    key={a}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 font-semibold border border-slate-200"
                  >
                    {a}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Cognitive Games, Caregiver Supervision, Security */}
        <section className="max-w-7xl mx-auto px-4 sm:px-8 pb-16 grid md:grid-cols-3 gap-6">
          <div className="rounded-3xl bg-white border border-sky-100 p-7 shadow-sm space-y-3">
            <div className="w-11 h-11 rounded-2xl bg-teal-50 border border-teal-200 flex items-center justify-center">
              <Gamepad2 className="w-6 h-6 text-teal-700" />
            </div>
            <h3 className="text-lg font-bold text-[#0f2537]">4 Cognitive Engagement Games</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Memory Match, Picture Recall, Number Sequence, and Word Association with Easy, Medium,
              and Hard levels, non-judgmental feedback, and session persistence.
            </p>
          </div>

          <div className="rounded-3xl bg-white border border-sky-100 p-7 shadow-sm space-y-3">
            <div className="w-11 h-11 rounded-2xl bg-sky-50 border border-sky-200 flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6 text-sky-700" />
            </div>
            <h3 className="text-lg font-bold text-[#0f2537]">Caregiver Supervision</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Human-in-the-loop memory approval workflow with explicit status tracking,
              caregiver-controlled reminders, and participation analytics.
            </p>
            <div className="flex flex-wrap gap-1.5 pt-1 text-xs font-semibold">
              <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900">
                Pending
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900">
                Approved
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-900">
                Rejected
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-sky-100 text-sky-900">
                Indexed
              </span>
            </div>
          </div>

          <div className="rounded-3xl bg-white border border-sky-100 p-7 shadow-sm space-y-3">
            <div className="w-11 h-11 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center">
              <Lock className="w-6 h-6 text-[#0f2537]" />
            </div>
            <h3 className="text-lg font-bold text-[#0f2537]">Privacy &amp; Security</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Argon2id password and PIN hashing, AES-256-GCM field encryption, JWT RBAC, PIN lockout
              protection, and strictly read-only AI reminder access.
            </p>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-800 pt-1">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>Non-clinical &amp; synthetic-demo safe</span>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-white border-t border-sky-100 py-8 px-4 sm:px-8">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-sm text-slate-600">
          <div className="space-y-1">
            <div className="font-bold text-[#0f2537] flex items-center gap-2">
              <Brain className="w-4 h-4 text-teal-700" />
              <span>MindBridge AI</span>
            </div>
            <p className="text-xs text-slate-500">
              Non-clinical memory assistance &amp; cognitive engagement platform for elderly users.
            </p>
          </div>
          <div className="flex items-center gap-5 text-xs font-semibold">
            <Link to="/patient/login" className="text-teal-800 hover:underline">
              Patient Login
            </Link>
            <Link to="/caregiver/login" className="text-[#0f2537] hover:underline">
              Caregiver Login
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};
