import React, { useCallback, useEffect, useState } from "react";
import { BookHeart, Clock, PlusCircle, Search, ShieldCheck, Volume2 } from "lucide-react";
import { agentsApi, memoriesApi } from "../../services/api";
import type { AgentExecutionSummary, MemoryItem } from "../../types";
import { useAuth } from "../../context/AuthContext";
import { useLanguage } from "../../context/LanguageContext";
import { LoadingState } from "../../components/LoadingState";
import { ErrorState } from "../../components/ErrorState";
import { AgentActivityPanel } from "../../components/AgentActivityPanel";
import { DemoProfileNotice } from "../../components/DemoProfileNotice";
import { speakText } from "../../utils/speech";

export const MemoryAssistantPage: React.FC = () => {
  const { user } = useAuth();
  const { language, t } = useLanguage();
  const [memories, setMemories] = useState<MemoryItem[]>([]);
  const [pendingMemories, setPendingMemories] = useState<MemoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [summary, setSummary] = useState<AgentExecutionSummary | null>(null);
  const [asking, setAsking] = useState(false);
  const [askError, setAskError] = useState("");
  const [voiceFeedback, setVoiceFeedback] = useState("");

  const [showSubmitForm, setShowSubmitForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [newMemory, setNewMemory] = useState({
    title: "",
    description: "",
    category: "family",
    related_people: "",
    event_date: "",
  });

  const loadMemories = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const approvedRes = await memoriesApi.list({ page: 1, page_size: 30 });
      setMemories(approvedRes.items);
      try {
        const pendingRes = await memoriesApi.list({
          page: 1,
          page_size: 20,
          status: "pending",
        });
        setPendingMemories(
          (pendingRes.items || []).filter((item) => item.status === "pending")
        );
      } catch {
        setPendingMemories([]);
      }
    } catch {
      setLoadError(t("errorLoadMemories"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadMemories();
  }, [loadMemories]);

  const askMemoryAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim() || asking) return;
    setAsking(true);
    setAskError("");
    setVoiceFeedback("");
    try {
      const res = await agentsApi.chat({
        message: question,
        language,
      });
      setAnswer(res.reply);
      setSummary(res.execution_summary);
    } catch {
      setAskError(t("errorLoadMemories"));
    } finally {
      setAsking(false);
    }
  };

  const handleSubmitMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemory.title.trim() || !newMemory.description.trim() || submitting) return;
    setSubmitting(true);
    setSubmitError("");
    setSubmitSuccess("");
    try {
      await memoriesApi.create({
        patient_id: user?.patient_id || undefined,
        title: newMemory.title.trim(),
        description: newMemory.description.trim(),
        category: newMemory.category,
        related_people: newMemory.related_people
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        event_date: newMemory.event_date.trim() || null,
        language,
      });
      setNewMemory({
        title: "",
        description: "",
        category: "family",
        related_people: "",
        event_date: "",
      });
      setSubmitSuccess(t("memorySavedNotice"));
      setShowSubmitForm(false);
      await loadMemories();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: { message?: string } } } })?.response
          ?.data?.error?.message || t("errorLoadMemories");
      setSubmitError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingState />;
  if (loadError) return <ErrorState message={loadError} onRetry={loadMemories} />;

  return (
    <div className="space-y-8">
      <DemoProfileNotice show={Boolean(user?.is_synthetic_demo)} />

      <section className="rounded-3xl bg-white border border-stone-200 p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <BookHeart className="w-8 h-8 text-teal-700 shrink-0 mt-1" />
            <div>
              <h2 className="text-2xl font-bold text-slate-900">
                {t("memoryAssistantTitle")}
              </h2>
              <p className="text-base text-slate-600">{t("memoryAssistantSubtitle")}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setSubmitSuccess("");
              setSubmitError("");
              setShowSubmitForm((v) => !v);
            }}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-indigo-700 text-white font-bold text-base hover:bg-indigo-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <PlusCircle className="w-5 h-5" />
            <span>{showSubmitForm ? t("closeForm") : t("shareMemoryButton")}</span>
          </button>
        </div>

        {submitSuccess && (
          <div
            role="status"
            className="rounded-2xl bg-amber-50 border border-amber-200 p-4 text-base text-amber-950 font-medium"
          >
            {submitSuccess}
          </div>
        )}

        {showSubmitForm && (
          <form
            onSubmit={handleSubmitMemory}
            className="rounded-2xl bg-stone-50 border border-stone-200 p-5 space-y-4"
          >
            <h3 className="text-xl font-bold text-slate-900">{t("submitMemoryTitle")}</h3>
            {submitError && (
              <div
                role="alert"
                className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-sm text-rose-900 font-medium"
              >
                {submitError}
              </div>
            )}
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="patient-mem-title"
                  className="block text-sm font-bold text-slate-800 mb-1"
                >
                  {t("memoryTitleLabel")}
                </label>
                <input
                  id="patient-mem-title"
                  required
                  value={newMemory.title}
                  onChange={(e) =>
                    setNewMemory({ ...newMemory, title: e.target.value })
                  }
                  placeholder={t("memoryTitleLabel")}
                  className="w-full px-4 py-3 rounded-xl border border-stone-300 bg-white text-base focus:border-teal-700 focus:ring-2 focus:ring-teal-500 focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="patient-mem-category"
                  className="block text-sm font-bold text-slate-800 mb-1"
                >
                  {t("memoryCategoryLabel")}
                </label>
                <select
                  id="patient-mem-category"
                  value={newMemory.category}
                  onChange={(e) =>
                    setNewMemory({ ...newMemory, category: e.target.value })
                  }
                  className="w-full px-4 py-3 rounded-xl border border-stone-300 bg-white text-base focus:border-teal-700 focus:ring-2 focus:ring-teal-500 focus:outline-none"
                >
                  <option value="family">Family</option>
                  <option value="hobby">Hobby</option>
                  <option value="festival">Festival</option>
                  <option value="travel">Travel</option>
                  <option value="music">Music</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="patient-mem-people"
                  className="block text-sm font-bold text-slate-800 mb-1"
                >
                  {t("memoryPeopleLabel")}
                </label>
                <input
                  id="patient-mem-people"
                  value={newMemory.related_people}
                  onChange={(e) =>
                    setNewMemory({ ...newMemory, related_people: e.target.value })
                  }
                  placeholder="Comma-separated"
                  className="w-full px-4 py-3 rounded-xl border border-stone-300 bg-white text-base focus:border-teal-700 focus:ring-2 focus:ring-teal-500 focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="patient-mem-date"
                  className="block text-sm font-bold text-slate-800 mb-1"
                >
                  {t("memoryDateLabel")}
                </label>
                <input
                  id="patient-mem-date"
                  value={newMemory.event_date}
                  onChange={(e) =>
                    setNewMemory({ ...newMemory, event_date: e.target.value })
                  }
                  placeholder="2018"
                  className="w-full px-4 py-3 rounded-xl border border-stone-300 bg-white text-base focus:border-teal-700 focus:ring-2 focus:ring-teal-500 focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label
                htmlFor="patient-mem-desc"
                className="block text-sm font-bold text-slate-800 mb-1"
              >
                {t("memoryStoryLabel")}
              </label>
              <textarea
                id="patient-mem-desc"
                required
                rows={3}
                value={newMemory.description}
                onChange={(e) =>
                  setNewMemory({ ...newMemory, description: e.target.value })
                }
                placeholder={t("memoryStoryLabel")}
                className="w-full px-4 py-3 rounded-xl border border-stone-300 bg-white text-base focus:border-teal-700 focus:ring-2 focus:ring-teal-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-3.5 rounded-2xl bg-teal-700 text-white font-bold text-base hover:bg-teal-800 disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              {submitting ? t("searching") : t("submitMemoryButton")}
            </button>
          </form>
        )}

        <form onSubmit={askMemoryAgent} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            aria-label={t("recallMemoryButton")}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={t("typePlaceholder")}
            className="flex-1 px-4 py-3.5 rounded-2xl border-2 border-stone-300 text-lg focus:border-teal-700 focus:ring-2 focus:ring-teal-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={asking || !question.trim()}
            className="px-6 py-3.5 rounded-2xl bg-teal-700 text-white font-bold text-lg flex items-center justify-center gap-2 hover:bg-teal-800 disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-teal-500"
          >
            <Search className="w-5 h-5" />
            <span>{asking ? t("searching") : t("recallMemoryButton")}</span>
          </button>
        </form>

        {askError && (
          <div
            role="alert"
            className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-base text-rose-900 font-medium"
          >
            {askError}
          </div>
        )}

        {answer && (
          <div className="grid lg:grid-cols-12 gap-5 pt-2">
            <div className="lg:col-span-7 rounded-2xl bg-emerald-50 border border-emerald-200 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-emerald-900 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" />
                  {t("groundedAnswerLabel")}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (!speakText(answer, language)) {
                      setVoiceFeedback(t("voiceUnavailableNotice"));
                    }
                  }}
                  className="inline-flex items-center gap-1.5 text-sm font-bold text-teal-800 hover:underline focus:outline-none focus:ring-2 focus:ring-teal-500 rounded-lg px-2 py-1"
                >
                  <Volume2 className="w-4 h-4" />
                  <span>{t("readAloud")}</span>
                </button>
              </div>
              <p className="text-xl text-slate-900 leading-relaxed">{answer}</p>
              {voiceFeedback && (
                <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg p-2">
                  {voiceFeedback}
                </p>
              )}
            </div>
            <div className="lg:col-span-5">
              <AgentActivityPanel summary={summary} />
            </div>
          </div>
        )}
      </section>

      {pendingMemories.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-xl font-bold text-amber-950 flex items-center gap-2">
            <Clock className="w-5 h-5 text-amber-700" />
            <span>
              {t("pendingSubmissionsTitle")} ({pendingMemories.length})
            </span>
          </h3>
          <div className="grid md:grid-cols-2 gap-4">
            {pendingMemories.map((m) => (
              <article
                key={m.id}
                className="rounded-2xl bg-amber-50 border border-amber-200 p-5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-lg font-bold text-slate-900">{m.title}</h4>
                  <span className="px-2.5 py-1 rounded-full text-xs font-bold uppercase bg-amber-200 text-amber-950">
                    {t("pendingApprovalBadge")}
                  </span>
                </div>
                <p className="text-base text-slate-700">{m.description}</p>
              </article>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-4">
        <h3 className="text-2xl font-bold text-slate-900">
          {t("approvedMemoriesTitle")} ({memories.length})
        </h3>
        {memories.length === 0 ? (
          <div className="rounded-2xl bg-white border border-stone-200 p-8 text-center text-lg text-slate-600">
            {t("noApprovedMemories")}
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-5">
            {memories.map((m) => (
              <article
                key={m.id}
                className="rounded-2xl bg-white border border-stone-200 p-6 shadow-sm space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <h4 className="text-xl font-bold text-slate-900">{m.title}</h4>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold uppercase shrink-0 ${
                      m.is_synthetic_demo
                        ? "bg-indigo-100 text-indigo-900"
                        : "bg-emerald-100 text-emerald-900"
                    }`}
                  >
                    {m.is_synthetic_demo
                      ? t("approvedDemoBadge")
                      : t("approvedVerifiedBadge")}
                  </span>
                </div>
                <p className="text-lg text-slate-700 leading-relaxed">{m.description}</p>
                <div className="flex flex-wrap gap-2 text-sm text-slate-600 pt-1">
                  <span className="px-2.5 py-0.5 rounded-lg bg-stone-100 font-semibold capitalize">
                    {m.category}
                  </span>
                  {m.event_date && (
                    <span className="px-2.5 py-0.5 rounded-lg bg-stone-100">
                      {m.event_date}
                    </span>
                  )}
                  {m.related_people.map((person) => (
                    <span
                      key={person}
                      className="px-2.5 py-0.5 rounded-lg bg-teal-50 text-teal-900"
                    >
                      {person}
                    </span>
                  ))}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
