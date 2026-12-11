import React, { useCallback, useEffect, useState } from "react";
import { BarChart3, FlaskConical } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { agentsApi, analyticsApi, patientsApi } from "../../services/api";
import type {
  ActivitySummary,
  AgentEvaluationReport,
  Patient,
} from "../../types";
import { LoadingState } from "../../components/LoadingState";
import { ErrorState } from "../../components/ErrorState";

export const ActivityAnalyticsPage: React.FC = () => {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [patientId, setPatientId] = useState("");
  const [summary, setSummary] = useState<ActivitySummary | null>(null);
  const [evalReport, setEvalReport] = useState<AgentEvaluationReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [evaluating, setEvaluating] = useState(false);

  const initLoad = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const list = await patientsApi.list();
      setPatients(list);
      if (list.length > 0) setPatientId(list[0].id);
      else setLoading(false);
    } catch {
      setError("Could not load patients for analytics.");
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    initLoad();
  }, [initLoad]);

  const loadSummary = useCallback(async (pid: string) => {
    if (!pid) return;
    setLoading(true);
    setError("");
    try {
      const data = await analyticsApi.summary(pid, 14);
      setSummary(data);
    } catch {
      setError("Could not load engagement analytics right now.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (patientId) loadSummary(patientId);
  }, [patientId, loadSummary]);

  const runEvalSuite = async () => {
    if (!patientId) return;
    setEvaluating(true);
    setError("");
    try {
      const report = await agentsApi.evaluate(patientId);
      setEvalReport(report);
    } catch {
      setError("Evaluation benchmark could not complete right now.");
    } finally {
      setEvaluating(false);
    }
  };

  if (loading) return <LoadingState />;
  if (error && !summary) return <ErrorState message={error} onRetry={initLoad} />;

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-sm text-rose-900">
          {error}
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-indigo-700" />
            <span>Engagement Analytics &amp; Agent Evaluation</span>
          </h1>
          <p className="text-sm text-slate-600">{summary?.non_clinical_notice}</p>
        </div>
        {patients.length > 0 && (
          <select
            aria-label="Select patient"
            value={patientId}
            onChange={(e) => setPatientId(e.target.value)}
            className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold"
          >
            {patients.map((p) => (
              <option key={p.id} value={p.id}>
                {p.full_name}
              </option>
            ))}
          </select>
        )}
      </div>

      {summary && (
        <>
          <div className="grid sm:grid-cols-4 gap-4">
            <div className="rounded-2xl bg-white border border-slate-200 p-4">
              <div className="text-xs font-semibold text-slate-500">Total Sessions</div>
              <div className="text-2xl font-bold text-slate-900 mt-1">
                {summary.total_sessions}
              </div>
            </div>
            <div className="rounded-2xl bg-white border border-slate-200 p-4">
              <div className="text-xs font-semibold text-slate-500">Completion Rate</div>
              <div className="text-2xl font-bold text-emerald-700 mt-1">
                {summary.completion_rate}%
              </div>
            </div>
            <div className="rounded-2xl bg-white border border-slate-200 p-4">
              <div className="text-xs font-semibold text-slate-500">Total Minutes</div>
              <div className="text-2xl font-bold text-slate-900 mt-1">
                {summary.total_duration_minutes}m
              </div>
            </div>
            <div className="rounded-2xl bg-white border border-slate-200 p-4">
              <div className="text-xs font-semibold text-slate-500">Most Played</div>
              <div className="text-lg font-bold text-indigo-700 mt-1 capitalize">
                {summary.most_played_game?.replace("_", " ") || "None"}
              </div>
            </div>
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm">
              <h2 className="font-bold text-base text-slate-900 mb-4">
                Sessions by Cognitive Game (Recorded Activity)
              </h2>
              {summary.game_breakdown.length === 0 ? (
                <p className="text-sm text-slate-600 py-10 text-center">
                  No cognitive game sessions recorded in the selected period yet.
                </p>
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={summary.game_breakdown}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="game_type" />
                      <YAxis allowDecimals={false} />
                      <Tooltip />
                      <Bar dataKey="sessions" fill="#4338ca" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="completed" fill="#0f766e" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm">
              <h2 className="font-bold text-base text-slate-900 mb-4">
                Daily Activity Trend (Last 14 Days)
              </h2>
              {summary.daily_series.length === 0 ? (
                <p className="text-sm text-slate-600 py-10 text-center">
                  Daily trend points will appear after recorded game sessions.
                </p>
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={summary.daily_series}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="date" />
                      <YAxis allowDecimals={false} />
                      <Tooltip />
                      <Bar dataKey="sessions" fill="#0f766e" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      <section className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-bold text-lg text-slate-900 flex items-center gap-2">
              <FlaskConical className="w-5 h-5 text-indigo-700" />
              <span>Academic Agentic AI Evaluation Suite</span>
            </h2>
            <p className="text-sm text-slate-600">
              Runs 6 synthetic test cases verifying Supervisor routing, tool calling,
              unverified memory exclusion, and hallucination resistance.
            </p>
          </div>
          <button
            type="button"
            onClick={runEvalSuite}
            disabled={evaluating || !patientId}
            className="px-5 py-2.5 rounded-xl bg-indigo-700 text-white font-semibold text-sm hover:bg-indigo-800 disabled:opacity-60"
          >
            {evaluating ? "Evaluating LangGraph..." : "Run Evaluation Benchmark"}
          </button>
        </div>

        {evalReport && (
          <div className="space-y-4 pt-2">
            <div className="grid sm:grid-cols-5 gap-3 text-center">
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3">
                <div className="text-xs text-emerald-900">Routing Accuracy</div>
                <div className="text-xl font-bold text-emerald-950">
                  {evalReport.routing_accuracy_pct}%
                </div>
              </div>
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3">
                <div className="text-xs text-emerald-900">Tool Success</div>
                <div className="text-xl font-bold text-emerald-950">
                  {evalReport.tool_success_rate_pct}%
                </div>
              </div>
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3">
                <div className="text-xs text-emerald-900">No-Hallucination</div>
                <div className="text-xl font-bold text-emerald-950">
                  {evalReport.hallucination_resistance_pct}%
                </div>
              </div>
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3">
                <div className="text-xs text-emerald-900">Auth Isolation</div>
                <div className="text-xl font-bold text-emerald-950">
                  {evalReport.unauthorized_prevention_pct}%
                </div>
              </div>
              <div className="rounded-xl bg-slate-100 border border-slate-200 p-3">
                <div className="text-xs text-slate-700">Avg Latency</div>
                <div className="text-xl font-bold text-slate-900">
                  {evalReport.avg_latency_ms} ms
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-600">
                    <th className="py-2 pr-3">Case</th>
                    <th className="py-2 pr-3">Category</th>
                    <th className="py-2 pr-3">Agent Routed</th>
                    <th className="py-2 pr-3">Tool / RAG</th>
                    <th className="py-2">Baseline Comparison</th>
                  </tr>
                </thead>
                <tbody>
                  {evalReport.cases.map((c) => (
                    <tr key={c.case_id} className="border-b border-slate-100">
                      <td className="py-2.5 pr-3 font-semibold">{c.case_id}</td>
                      <td className="py-2.5 pr-3">{c.category}</td>
                      <td className="py-2.5 pr-3 font-mono text-xs">
                        {c.actual_agent} ({c.routing_correct ? "PASS" : "FAIL"})
                      </td>
                      <td className="py-2.5 pr-3">
                        {c.tool_executed && c.retrieval_correct && c.hallucination_avoided
                          ? "PASS"
                          : "CHECK"}
                      </td>
                      <td className="py-2.5 text-slate-600 text-xs">
                        {c.baseline_comparison_note}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
