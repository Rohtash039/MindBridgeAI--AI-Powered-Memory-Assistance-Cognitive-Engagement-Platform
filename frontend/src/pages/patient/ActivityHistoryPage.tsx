import React, { useCallback, useEffect, useState } from "react";
import { History } from "lucide-react";
import { gamesApi } from "../../services/api";
import type { GameSession } from "../../types";
import { useLanguage } from "../../context/LanguageContext";
import { getLocalizedGameMeta } from "../../utils/gameTranslations";
import { LoadingState } from "../../components/LoadingState";
import { ErrorState } from "../../components/ErrorState";

export const ActivityHistoryPage: React.FC = () => {
  const { language, t } = useLanguage();
  const [sessions, setSessions] = useState<GameSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await gamesApi.listSessions();
      setSessions(data);
    } catch {
      setError(t("errorLoadHistory"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={loadHistory} />;

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-white border border-sky-100 p-6 shadow-sm">
        <h2 className="text-3xl font-extrabold text-[#0f2537] flex items-center gap-2.5">
          <History className="w-8 h-8 text-teal-700" />
          <span>{t("activityHistoryTitle")}</span>
        </h2>
        <p className="text-base text-slate-600 mt-1">{t("activityHistorySubtitle")}</p>
      </div>

      {sessions.length === 0 ? (
        <div className="rounded-3xl bg-white border border-sky-100 p-8 text-center text-lg text-slate-600">
          {t("noGames")}
        </div>
      ) : (
        <div className="space-y-4">
          {sessions.map((s) => (
            <div
              key={s.id}
              className="rounded-2xl bg-white border border-sky-100 p-5 shadow-sm flex flex-wrap items-center justify-between gap-4"
            >
              <div>
                <h3 className="text-xl font-bold text-[#0f2537]">
                  {getLocalizedGameMeta(s.game_type, language).title} ({t(s.difficulty)})
                </h3>
                <p className="text-base text-slate-700 mt-1">
                  {s.encouraging_feedback}
                </p>
                <p className="text-sm text-slate-500 mt-1">
                  {new Date(s.started_at).toLocaleString()} • {s.duration_seconds}s
                </p>
              </div>
              <span
                className={`px-4 py-1.5 rounded-full font-bold text-sm capitalize ${
                  s.status === "completed"
                    ? "bg-teal-100 text-teal-900"
                    : "bg-amber-100 text-amber-900"
                }`}
              >
                {s.status}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
