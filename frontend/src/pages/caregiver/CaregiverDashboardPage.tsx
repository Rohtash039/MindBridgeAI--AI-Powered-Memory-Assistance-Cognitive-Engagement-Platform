import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  Bell,
  Bot,
  CheckSquare,
  Gamepad2,
  ShieldCheck,
  Users,
} from "lucide-react";
import { agentsApi, caregiversApi } from "../../services/api";
import type { ActivitySummary, AgentChatResponse, Patient } from "../../types";
import { useLanguage } from "../../context/LanguageContext";
import { LoadingState } from "../../components/LoadingState";
import { ErrorState } from "../../components/ErrorState";
import { AgentActivityPanel } from "../../components/AgentActivityPanel";
import { DemoProfileNotice } from "../../components/DemoProfileNotice";

interface OverviewData {
  patients: Patient[];
  selected_patient: Patient | null;
  pending_memories_count: number;
  approved_memories_count: number;
  active_reminders_count: number;
  activity_summary: ActivitySummary | null;
}

export const CaregiverDashboardPage: React.FC = () => {
  const { language } = useLanguage();
  const [data, setData] = useState<OverviewData | null>(null);
  const [selectedId, setSelectedId] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [agentInput, setAgentInput] = useState("Summarize this week's activities.");
  const [agentResp, setAgentResp] = useState<AgentChatResponse | null>(null);
  const [asking, setAsking] = useState(false);

  const loadOverview = (pid?: string) => {
    setLoading(true);
    setError("");
    caregiversApi
      .dashboardOverview(pid)
      .then((res) => {
        setData(res);
        if (!pid && res.selected_patient) {
          setSelectedId(res.selected_patient.id);
        }
      })
      .catch(() => setError("Could not load caregiver overview."))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadOverview(selectedId);
  }, [selectedId]);

  const askSupervisorAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data?.selected_patient || !agentInput.trim()) return;
    setAsking(true);
    try {
      const res = await agentsApi.chat({
        message: agentInput,
        patient_id: data.selected_patient.id,
        language,
      });
      setAgentResp(res);
    } finally {
      setAsking(false);
    }
  };

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={() => loadOverview(selectedId)} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Caregiver Dashboard</h1>
          <p className="text-sm text-slate-600">
            Monitor participation, approve memories for RAG, and test LangGraph agents.
          </p>
        </div>

        {data && data.patients.length > 0 && (
          <select
            value={selectedId || data.selected_patient?.id || ""}
            onChange={(e) => setSelectedId(e.target.value)}
            className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white font-semibold text-sm text-slate-800"
          >
            {data.patients.map((p) => (
              <option key={p.id} value={p.id}>
                {p.full_name} ({p.patient_code})
              </option>
            ))}
          </select>
        )}
      </div>

      {!data?.selected_patient ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center space-y-4">
          <Users className="w-10 h-10 text-indigo-700 mx-auto" />
          <h2 className="text-xl font-bold text-slate-900">No Patient Linked Yet</h2>
          <p className="text-slate-600">
            Create a patient profile in Patient Management to begin adding memories and reminders.
          </p>
          <Link
            to="/caregiver/patients"
            className="inline-block px-5 py-2.5 rounded-xl bg-indigo-700 text-white font-semibold"
          >
            Add First Patient
          </Link>
        </div>
      ) : (
        <>
          <DemoProfileNotice show={Boolean(data.selected_patient.is_synthetic_demo)} />
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Link
              to="/caregiver/approvals"
              className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm hover:border-indigo-300"
            >
              <div className="flex items-center justify-between text-amber-700 font-semibold text-sm">
                <span>Pending Approval</span>
                <CheckSquare className="w-5 h-5" />
              </div>
              <div className="text-3xl font-bold text-slate-900 mt-2">
                {data.pending_memories_count}
              </div>
              <div className="text-xs text-slate-500 mt-1">
                Excluded from AI until approved
              </div>
            </Link>

            <Link
              to="/caregiver/memories"
              className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm hover:border-indigo-300"
            >
              <div className="flex items-center justify-between text-sky-800 font-semibold text-sm">
                <span>Indexed RAG Memories</span>
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div className="text-3xl font-bold text-slate-900 mt-2">
                {data.approved_memories_count}
              </div>
              <div className="text-xs text-slate-500 mt-1">
                Indexed & searchable by AI
              </div>
            </Link>

            <Link
              to="/caregiver/reminders"
              className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm hover:border-indigo-300"
            >
              <div className="flex items-center justify-between text-indigo-700 font-semibold text-sm">
                <span>Active Reminders</span>
                <Bell className="w-5 h-5" />
              </div>
              <div className="text-3xl font-bold text-slate-900 mt-2">
                {data.active_reminders_count}
              </div>
              <div className="text-xs text-slate-500 mt-1">
                Caregiver-controlled schedule
              </div>
            </Link>

            <Link
              to="/caregiver/analytics"
              className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm hover:border-indigo-300"
            >
              <div className="flex items-center justify-between text-teal-700 font-semibold text-sm">
                <span>7-Day Game Sessions</span>
                <Gamepad2 className="w-5 h-5" />
              </div>
              <div className="text-3xl font-bold text-slate-900 mt-2">
                {data.activity_summary?.total_sessions ?? 0}
              </div>
              <div className="text-xs text-slate-500 mt-1">
                {data.activity_summary?.completion_rate ?? 0}% completion rate
              </div>
            </Link>
          </div>

          <div className="grid lg:grid-cols-12 gap-6">
            <section className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 p-6 shadow-sm space-y-4">
              <div className="flex items-center gap-2 font-bold text-lg text-slate-900">
                <Bot className="w-5 h-5 text-indigo-700" />
                <span>MindBridge AI Caregiver Assistant (Activity, Reminders &amp; Memory)</span>
              </div>
              <form onSubmit={askSupervisorAgent} className="flex gap-2">
                <input
                  type="text"
                  value={agentInput}
                  onChange={(e) => setAgentInput(e.target.value)}
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                  placeholder="Ask e.g. 'Summarize this week's activities.'"
                />
                <button
                  type="submit"
                  disabled={asking}
                  className="px-4 py-2.5 rounded-xl bg-indigo-700 text-white font-semibold text-sm hover:bg-indigo-800 disabled:opacity-60"
                >
                  {asking ? "Running..." : "Run Agent"}
                </button>
              </form>

              {agentResp ? (
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2">
                  <div className="text-xs font-bold uppercase text-indigo-700 flex items-center gap-1.5">
                    <Activity className="w-4 h-4" />
                    <span>{agentResp.execution_summary.selected_agent}</span>
                  </div>
                  <p className="text-sm text-slate-800 leading-relaxed">
                    {agentResp.reply}
                  </p>
                </div>
              ) : (
                <p className="text-sm text-slate-500">
                  Run a query to test the Activity Analysis Agent or Memory Agent directly from the Caregiver Studio.
                </p>
              )}
            </section>

            <section className="lg:col-span-5">
              <AgentActivityPanel summary={agentResp?.execution_summary || null} />
            </section>
          </div>
        </>
      )}
    </div>
  );
};
