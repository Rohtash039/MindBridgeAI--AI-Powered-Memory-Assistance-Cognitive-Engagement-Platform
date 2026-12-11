import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Bell,
  BookHeart,
  Gamepad2,
  History,
  MessageCircleHeart,
} from "lucide-react";
import { gamesApi, remindersApi } from "../../services/api";
import type { GameSession, ReminderItem } from "../../types";
import { useAuth } from "../../context/AuthContext";
import { useLanguage } from "../../context/LanguageContext";
import { getLocalizedGameMeta } from "../../utils/gameTranslations";
import { LoadingState } from "../../components/LoadingState";
import { ErrorState } from "../../components/ErrorState";
import { DemoProfileNotice } from "../../components/DemoProfileNotice";

export const PatientDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const { language, t } = useLanguage();
  const [reminders, setReminders] = useState<ReminderItem[]>([]);
  const [sessions, setSessions] = useState<GameSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [rem, ses] = await Promise.all([
        remindersApi.list(),
        gamesApi.listSessions(),
      ]);
      setReminders(rem.slice(0, 3));
      setSessions(ses.slice(0, 3));
    } catch {
      setError(t("errorLoadDashboard"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={loadDashboard} />;

  return (
    <div className="space-y-7">
      <DemoProfileNotice show={Boolean(user?.is_synthetic_demo)} />

      <section className="rounded-3xl bg-[#0f2537] text-white p-8 shadow-sm border border-slate-800">
        <h2 className="text-3xl sm:text-4xl font-extrabold">
          {t("welcomeGreeting")}
        </h2>
        <p className="text-sky-100 text-lg mt-2">
          {user?.full_name} — {t("welcomeBackSubtitle")}
        </p>

        <div className="grid sm:grid-cols-3 gap-4 mt-7">
          <Link
            to="/patient/companion"
            className="flex items-center gap-3.5 bg-white text-[#0f2537] rounded-2xl p-5 font-bold text-lg hover:bg-sky-50 shadow-xs focus:outline-none focus:ring-2 focus:ring-teal-400"
          >
            <MessageCircleHeart className="w-7 h-7 text-teal-700 shrink-0" />
            <span>{t("askCompanion")}</span>
          </Link>
          <Link
            to="/patient/games"
            className="flex items-center gap-3.5 bg-white text-[#0f2537] rounded-2xl p-5 font-bold text-lg hover:bg-sky-50 shadow-xs focus:outline-none focus:ring-2 focus:ring-teal-400"
          >
            <Gamepad2 className="w-7 h-7 text-sky-700 shrink-0" />
            <span>{t("playGames")}</span>
          </Link>
          <Link
            to="/patient/memories"
            className="flex items-center gap-3.5 bg-white text-[#0f2537] rounded-2xl p-5 font-bold text-lg hover:bg-sky-50 shadow-xs focus:outline-none focus:ring-2 focus:ring-teal-400"
          >
            <BookHeart className="w-7 h-7 text-teal-700 shrink-0" />
            <span>{t("navMemories")}</span>
          </Link>
        </div>
      </section>

      <div className="grid lg:grid-cols-2 gap-6">
        <section className="rounded-3xl bg-white border border-sky-100 p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-2xl font-bold text-[#0f2537] flex items-center gap-2">
              <Bell className="w-6 h-6 text-sky-700" />
              <span>{t("upcomingReminders")}</span>
            </h3>
            <Link
              to="/patient/reminders"
              className="text-teal-800 font-bold text-sm hover:underline"
            >
              {t("viewAll")}
            </Link>
          </div>

          {reminders.length === 0 ? (
            <p className="text-lg text-slate-600 py-4">{t("noReminders")}</p>
          ) : (
            <div className="space-y-3">
              {reminders.map((r) => (
                <div
                  key={r.id}
                  className="rounded-2xl bg-[#f4f8fc] border border-sky-100 p-4"
                >
                  <div className="font-bold text-lg text-[#0f2537]">{r.title}</div>
                  <div className="text-base text-slate-600 mt-1">{r.description}</div>
                  <div className="text-sm font-semibold text-teal-800 mt-2">
                    {r.scheduled_for.replace("T", " • ")} • {r.recurrence}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-3xl bg-white border border-sky-100 p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-2xl font-bold text-[#0f2537] flex items-center gap-2">
              <History className="w-6 h-6 text-teal-700" />
              <span>{t("recentActivity")}</span>
            </h3>
            <Link
              to="/patient/history"
              className="text-teal-800 font-bold text-sm hover:underline"
            >
              {t("viewAll")}
            </Link>
          </div>

          {sessions.length === 0 ? (
            <p className="text-lg text-slate-600 py-4">{t("noGames")}</p>
          ) : (
            <div className="space-y-3">
              {sessions.map((s) => (
                <div
                  key={s.id}
                  className="rounded-2xl bg-[#f4f8fc] border border-sky-100 p-4 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-bold text-lg text-[#0f2537]">
                      {getLocalizedGameMeta(s.game_type, language).title} ({t(s.difficulty)})
                    </div>
                    <div className="text-sm text-slate-600 mt-0.5">
                      {s.encouraging_feedback}
                    </div>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-teal-100 text-teal-900 font-bold text-xs uppercase shrink-0">
                    {s.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
