import React, { useEffect, useState } from "react";
import { ShieldAlert } from "lucide-react";
import { healthApi } from "../services/api";
import type { HealthStatus } from "../types";
import { useLanguage } from "../context/LanguageContext";

export const NonClinicalBanner: React.FC = () => {
  const { t } = useLanguage();
  const [health, setHealth] = useState<HealthStatus | null>(null);

  useEffect(() => {
    healthApi
      .getHealth()
      .then(setHealth)
      .catch(() => null);
  }, []);

  return (
    <div className="bg-[#0f2537] text-slate-100 border-b border-slate-800 px-4 py-2 text-xs sm:text-sm">
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sky-100">
          <ShieldAlert className="w-4 h-4 text-teal-300 shrink-0" />
          <span>{t("nonClinicalDisclaimer")}</span>
        </div>
        {health && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span
              className={`px-2.5 py-0.5 rounded-full font-semibold ${
                health.llm_provider.configured
                  ? "bg-teal-900/80 text-teal-200 border border-teal-600/60"
                  : "bg-slate-800 text-sky-200 border border-slate-700"
              }`}
            >
              LLM:{" "}
              {health.llm_provider.configured
                ? `${health.llm_provider.effective_provider} (${health.llm_provider.model})`
                : "Local Dev Mock (API key not configured)"}
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-full font-semibold ${
                health.vector_store.atlas_vector_search_active
                  ? "bg-teal-900/80 text-teal-200 border border-teal-600/60"
                  : "bg-slate-800 text-sky-200 border border-slate-700"
              }`}
            >
              Vector:{" "}
              {health.vector_store.atlas_vector_search_active
                ? "MongoDB Atlas Active"
                : "Local Cosine Fallback (Atlas Inactive)"}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
