import React from "react";
import {
  Activity,
  ArrowRight,
  Bot,
  CheckCircle2,
  Database,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import type { AgentExecutionSummary } from "../types";
import { useLanguage } from "../context/LanguageContext";

interface Props {
  summary: AgentExecutionSummary | null;
}

export const AgentActivityPanel: React.FC<Props> = ({ summary }) => {
  const { t } = useLanguage();

  if (!summary) {
    return (
      <div className="rounded-2xl border border-sky-200/80 bg-white p-6 shadow-sm space-y-3">
        <div className="flex items-center gap-2.5 text-[#0f2537] font-bold text-base">
          <div className="w-9 h-9 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center">
            <Bot className="w-5 h-5 text-teal-700" />
          </div>
          <h3>{t("agentTraceTitle")}</h3>
        </div>
        <p className="text-sm text-slate-600 leading-relaxed">
          Send a message to watch the MindBridge AI LangGraph pipeline in action: Supervisor routing,
          authorized tool calls, Atlas/local RAG retrieval, Safety Validation, and response synthesis.
        </p>
        <div className="flex flex-wrap items-center gap-1.5 pt-1 text-xs text-slate-500">
          {["User Query", "Supervisor Agent", "Specialized Agent", "Safety Validation", "Response"].map(
            (step, idx, arr) => (
              <React.Fragment key={step}>
                <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-medium">
                  {step}
                </span>
                {idx < arr.length - 1 && <ArrowRight className="w-3.5 h-3.5 text-slate-400" />}
              </React.Fragment>
            )
          )}
        </div>
      </div>
    );
  }

  const pipelineSteps =
    summary.pipeline_steps && summary.pipeline_steps.length > 0
      ? summary.pipeline_steps
      : [
          "User Query",
          "Supervisor Agent",
          summary.selected_agent,
          ...(summary.retrieval_performed ? ["Vector Search", "Context Retrieval"] : []),
          "Safety Validation",
          summary.llm_is_mock ? "Mock Dev Response" : "Gemini Response",
        ];

  return (
    <div className="rounded-2xl border border-sky-200 bg-white p-6 shadow-sm space-y-5">
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
        <div className="flex items-center gap-2.5 text-[#0f2537] font-bold text-base">
          <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center">
            <Bot className="w-5 h-5 text-teal-700" />
          </div>
          <h3>{t("agentTraceTitle")}</h3>
        </div>
        <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-sky-50 text-sky-900 border border-sky-200">
          {summary.latency_ms} ms
        </span>
      </div>

      <div className="space-y-2">
        <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Execution Pipeline
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {pipelineSteps.map((step, idx) => (
            <React.Fragment key={`${step}-${idx}`}>
              <span
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                  step.includes("Safety")
                    ? "bg-emerald-50 text-emerald-900 border-emerald-200"
                    : step.includes("Vector") || step.includes("Context")
                    ? "bg-sky-50 text-sky-900 border-sky-200"
                    : "bg-slate-50 text-slate-800 border-slate-200"
                }`}
              >
                {step}
              </span>
              {idx < pipelineSteps.length - 1 && (
                <ArrowRight className="w-3.5 h-3.5 text-teal-600 shrink-0" />
              )}
            </React.Fragment>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
        <div className="rounded-xl bg-[#f4f8fc] p-3 border border-sky-100">
          <div className="text-xs uppercase tracking-wide text-slate-500 font-semibold">
            Detected Intent
          </div>
          <div className="font-semibold text-slate-900 mt-0.5">
            {summary.detected_intent}
          </div>
        </div>
        <div className="rounded-xl bg-[#f4f8fc] p-3 border border-sky-100">
          <div className="text-xs uppercase tracking-wide text-slate-500 font-semibold">
            Selected Agent
          </div>
          <div className="font-semibold text-teal-800 mt-0.5">
            {summary.selected_agent}
          </div>
        </div>
      </div>

      <div className="space-y-2 text-sm">
        <div className="flex items-center gap-2 font-semibold text-slate-800">
          <Wrench className="w-4 h-4 text-sky-700" />
          <span>Authorized Tools Executed</span>
        </div>
        {summary.tools_executed.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {summary.tools_executed.map((tool, i) => (
              <span
                key={`${tool}-${i}`}
                className="px-2.5 py-1 rounded-lg bg-sky-50 text-sky-900 text-xs font-semibold border border-sky-200"
              >
                {tool}
              </span>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-500">No backend data tools needed for this turn.</p>
        )}
      </div>

      <div className="space-y-2 text-sm">
        <div className="flex items-center gap-2 font-semibold text-slate-800">
          <Database className="w-4 h-4 text-teal-700" />
          <span>
            Vector RAG Retrieval:{" "}
            {summary.retrieval_performed ? "Performed (Pre-Filtered)" : "Not Triggered"}
          </span>
        </div>
        {summary.grounded_sources.length > 0 && (
          <div className="space-y-1.5">
            {summary.grounded_sources.map((src) => (
              <div
                key={src.memory_id}
                className="flex items-center justify-between rounded-xl bg-teal-50/70 border border-teal-200 px-3 py-2 text-xs"
              >
                <span className="font-semibold text-teal-950 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0" />
                  <span>
                    {src.title} {src.is_synthetic_demo ? "(Demo)" : ""}
                  </span>
                </span>
                <span className="text-teal-800 font-bold shrink-0">
                  {src.score.toFixed(2)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs text-slate-600">
        <span className="flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          Status: <strong>{summary.status}</strong> • Safety:{" "}
          <strong>{summary.safety_passed === false ? "Flagged" : "Passed"}</strong>
        </span>
        <span className="flex items-center gap-1.5">
          <Activity className="w-4 h-4 text-slate-500" />
          {summary.llm_provider}
          {summary.llm_is_mock ? " (dev fallback)" : ""}
        </span>
      </div>
    </div>
  );
};
