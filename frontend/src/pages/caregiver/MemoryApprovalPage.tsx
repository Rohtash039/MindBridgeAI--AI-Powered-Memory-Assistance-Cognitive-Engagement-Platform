import React, { useCallback, useEffect, useState } from "react";
import { Check, CheckSquare, ShieldAlert, X } from "lucide-react";
import { memoriesApi, patientsApi } from "../../services/api";
import type { MemoryItem, Patient } from "../../types";
import { LoadingState } from "../../components/LoadingState";
import { ErrorState } from "../../components/ErrorState";
import { DemoProfileNotice } from "../../components/DemoProfileNotice";

export const MemoryApprovalPage: React.FC = () => {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [patientId, setPatientId] = useState("");
  const [memories, setMemories] = useState<MemoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});

  const initLoad = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const list = await patientsApi.list();
      setPatients(list);
      if (list.length > 0) setPatientId(list[0].id);
      else setLoading(false);
    } catch {
      setError("Could not load patient approval queues.");
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    initLoad();
  }, [initLoad]);

  const loadMemories = useCallback(async (pid: string) => {
    if (!pid) return;
    setLoading(true);
    setError("");
    try {
      const res = await memoriesApi.list({ patient_id: pid, page: 1, page_size: 50 });
      setMemories(res.items);
    } catch {
      setError("Could not load memories for approval.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (patientId) loadMemories(patientId);
  }, [patientId, loadMemories]);

  const handleDecision = async (
    memoryId: string,
    decision: "approved" | "rejected"
  ) => {
    setError("");
    try {
      await memoriesApi.review(memoryId, decision, reviewNotes[memoryId]);
      await loadMemories(patientId);
    } catch {
      setError("Failed to submit review decision. Please try again.");
    }
  };

  if (loading) return <LoadingState />;
  if (error && patients.length === 0) return <ErrorState message={error} onRetry={initLoad} />;

  const pending = memories.filter((m) => m.status === "pending");
  const reviewed = memories.filter((m) => m.status !== "pending");
  const selectedPatient = patients.find((p) => p.id === patientId);
  const formatStatusBadge = (m: MemoryItem) => {
    const label = m.status.charAt(0).toUpperCase() + m.status.slice(1);
    return m.is_synthetic_demo ? `${label} (Demo)` : label;
  };

  return (
    <div className="space-y-6">
      <DemoProfileNotice show={Boolean(selectedPatient?.is_synthetic_demo)} />
      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-sm text-rose-900">
          {error}
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <CheckSquare className="w-6 h-6 text-indigo-700" />
            <span>Human-in-the-Loop Memory Approval</span>
          </h1>
          <p className="text-sm text-slate-600">
            Approving a memory marks it caregiver-verified and triggers chunked embedding indexing
            for authorized vector retrieval.
          </p>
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

      <section className="space-y-4">
        <h2 className="font-bold text-lg text-amber-900 flex items-center gap-2">
          <ShieldAlert className="w-5 h-5 text-amber-700" />
          <span>Pending Review Queue ({pending.length})</span>
        </h2>

        {pending.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-6 text-slate-600 text-sm">
            All memories for this patient have been reviewed.
          </div>
        ) : (
          <div className="space-y-4">
            {pending.map((m) => (
              <div
                key={m.id}
                className="rounded-2xl bg-white border-2 border-amber-200 p-5 shadow-sm space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-lg text-slate-900">{m.title}</h3>
                    <p className="text-sm text-slate-700 mt-1">{m.description}</p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-bold uppercase">
                    {formatStatusBadge(m)}
                  </span>
                </div>
                <div className="flex flex-col sm:flex-row gap-3 pt-2">
                  <input
                    type="text"
                    aria-label={`Verification note for ${m.title}`}
                    placeholder="Optional caregiver verification note..."
                    value={reviewNotes[m.id] || ""}
                    onChange={(e) =>
                      setReviewNotes({ ...reviewNotes, [m.id]: e.target.value })
                    }
                    className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => handleDecision(m.id, "approved")}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 text-white font-semibold text-sm hover:bg-emerald-800"
                  >
                    <Check className="w-4 h-4" />
                    <span>Approve &amp; Index RAG</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDecision(m.id, "rejected")}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-rose-700 text-white font-semibold text-sm hover:bg-rose-800"
                  >
                    <X className="w-4 h-4" />
                    <span>Reject</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-bold text-lg text-slate-900">
          Reviewed History &amp; Audit Trail ({reviewed.length})
        </h2>
        {reviewed.map((m) => (
          <div
            key={m.id}
            className="rounded-2xl bg-white border border-slate-200 p-4 space-y-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-bold text-slate-900">{m.title}</div>
                <div className="text-xs text-slate-600 mt-0.5">
                  Verified: {String(m.is_verified_by_caregiver)} • Indexing:{" "}
                  <strong
                    className={
                      m.indexing_status === "indexing_failed"
                        ? "text-rose-700"
                        : m.indexing_status === "indexed"
                        ? "text-teal-800"
                        : "text-slate-700"
                    }
                  >
                    {m.indexing_status === "indexing_failed"
                      ? "Indexing Failed"
                      : m.indexing_status === "indexed" || m.embedding_indexed
                      ? "Indexed"
                      : "Not Indexed"}
                  </strong>{" "}
                  • Audit entries: {m.audit_log.length}
                </div>
              </div>
              <span
                className={`px-3 py-1 rounded-full text-xs font-bold uppercase ${
                  m.status === "approved"
                    ? "bg-emerald-100 text-emerald-900"
                    : "bg-rose-100 text-rose-900"
                }`}
              >
                {formatStatusBadge(m)}
              </span>
            </div>
            {m.audit_log.length > 0 && (
              <div className="border-t border-slate-100 pt-2 space-y-1 text-xs text-slate-600">
                {m.audit_log.slice(-3).map((entry, idx) => (
                  <div key={idx}>
                    <strong className="uppercase">{entry.action}</strong> •{" "}
                    {new Date(entry.timestamp).toLocaleString()}
                    {entry.note ? ` — ${entry.note}` : ""}
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </section>
    </div>
  );
};
