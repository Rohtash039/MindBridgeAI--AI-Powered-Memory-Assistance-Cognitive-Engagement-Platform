import React, { useCallback, useEffect, useState } from "react";
import { Server, Settings, UserCircle2 } from "lucide-react";
import { agentsApi, healthApi } from "../../services/api";
import type { HealthStatus } from "../../types";
import { useAuth } from "../../context/AuthContext";
import { LoadingState } from "../../components/LoadingState";
import { ErrorState } from "../../components/ErrorState";

export const CaregiverSettingsPage: React.FC = () => {
  const { user } = useAuth();
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [agentStatus, setAgentStatus] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [h, a] = await Promise.all([healthApi.getHealth(), agentsApi.status()]);
      setHealth(h);
      setAgentStatus(a);
    } catch {
      setError("Could not load system runtime status right now.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={loadSettings} />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0f2537] flex items-center gap-2">
          <Settings className="w-6 h-6 text-teal-700" />
          <span>Account &amp; Runtime Status</span>
        </h1>
        <p className="text-sm text-slate-600">
          Caregiver session details and live status of MongoDB Atlas, Vector Search, and LLM providers.
        </p>
      </div>

      {user && (
        <div className="rounded-2xl bg-white border border-sky-100 p-5 shadow-xs space-y-2">
          <h2 className="font-bold text-base text-[#0f2537] flex items-center gap-2">
            <UserCircle2 className="w-4 h-4 text-teal-700" />
            <span>Authenticated Caregiver Profile</span>
          </h2>
          <div className="grid sm:grid-cols-3 gap-4 text-sm pt-1">
            <div>
              <span className="text-slate-500 block">Full Name</span>
              <strong className="text-slate-900">{user.full_name}</strong>
            </div>
            <div>
              <span className="text-slate-500 block">Email</span>
              <strong className="text-slate-900">{user.email || "Demo Caregiver"}</strong>
            </div>
            <div>
              <span className="text-slate-500 block">Role &amp; Mode</span>
              <strong className="text-slate-900 capitalize">
                {user.role} {user.is_synthetic_demo ? "(Synthetic Demo)" : ""}
              </strong>
            </div>
          </div>
        </div>
      )}

      {health && (
        <div className="grid md:grid-cols-2 gap-5">
          <div className="rounded-2xl bg-white border border-sky-100 p-5 shadow-xs space-y-2">
            <h2 className="font-bold text-base text-[#0f2537] flex items-center gap-2">
              <Server className="w-4 h-4 text-teal-700" />
              <span>Database &amp; Vector Store</span>
            </h2>
            <p className="text-sm text-slate-700">
              Database Mode: <strong>{health.database_mode}</strong>
            </p>
            <p className="text-sm text-slate-700">
              Atlas Vector Search Active:{" "}
              <strong>{String(health.vector_store.atlas_vector_search_active)}</strong>
            </p>
            <p className="text-sm text-slate-700">
              Vector Mode: <strong>{health.vector_store.mode}</strong>
            </p>
            <p className="text-sm text-slate-700">
              Embedding Provider: <strong>{health.vector_store.embedding_provider}</strong>
            </p>
          </div>

          <div className="rounded-2xl bg-white border border-sky-100 p-5 shadow-xs space-y-2">
            <h2 className="font-bold text-base text-[#0f2537]">LLM Provider Status</h2>
            <p className="text-sm text-slate-700">
              Requested Provider: <strong>{health.llm_provider.requested_provider}</strong>
            </p>
            <p className="text-sm text-slate-700">
              Effective Provider: <strong>{health.llm_provider.effective_provider}</strong>
            </p>
            <p className="text-sm text-slate-700">
              Status: <strong>{health.llm_provider.status}</strong>
            </p>
            <p className="text-sm text-slate-700">
              Model: <strong>{health.llm_provider.model}</strong>
            </p>
          </div>
        </div>
      )}

      {agentStatus && (
        <div className="rounded-2xl bg-white border border-sky-100 p-5 shadow-xs space-y-3">
          <h2 className="font-bold text-base text-[#0f2537]">
            MongoDB Atlas Vector Search Index Specification
          </h2>
          <pre className="bg-[#0f2537] text-sky-100 rounded-xl p-4 text-xs overflow-x-auto">
            {JSON.stringify(agentStatus.atlas_vector_index_spec, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
};
