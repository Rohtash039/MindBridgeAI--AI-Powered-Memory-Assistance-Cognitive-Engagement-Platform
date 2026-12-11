import React, { useCallback, useEffect, useState } from "react";
import { Bell, ShieldCheck } from "lucide-react";
import { remindersApi } from "../../services/api";
import type { ReminderItem } from "../../types";
import { useLanguage } from "../../context/LanguageContext";
import { LoadingState } from "../../components/LoadingState";
import { ErrorState } from "../../components/ErrorState";

export const PatientRemindersPage: React.FC = () => {
  const { t } = useLanguage();
  const [reminders, setReminders] = useState<ReminderItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadReminders = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await remindersApi.list();
      setReminders(data);
    } catch {
      setError(t("errorLoadReminders"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadReminders();
  }, [loadReminders]);

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={loadReminders} />;

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-white border border-sky-100 p-6 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-extrabold text-[#0f2537] flex items-center gap-2.5">
            <Bell className="w-8 h-8 text-sky-700" />
            <span>{t("upcomingReminders")}</span>
          </h2>
          <p className="text-base text-slate-600 mt-1">{t("remindersManagedNote")}</p>
        </div>
        <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-teal-50 text-teal-900 border border-teal-200 text-sm font-bold">
          <ShieldCheck className="w-4 h-4 text-teal-700" />
          <span>{t("remindersReadOnlyBadge")}</span>
        </span>
      </div>

      {reminders.length === 0 ? (
        <div className="rounded-3xl bg-white border border-sky-100 p-8 text-center text-lg text-slate-600">
          {t("noReminders")}
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-5">
          {reminders.map((r) => (
            <div
              key={r.id}
              className="rounded-3xl bg-white border border-sky-200 p-6 shadow-sm space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-2xl font-bold text-[#0f2537]">{r.title}</h3>
                <span className="px-3 py-1 rounded-full bg-sky-100 text-sky-900 text-xs font-bold uppercase">
                  {r.recurrence}
                </span>
              </div>
              {r.description && <p className="text-lg text-slate-700">{r.description}</p>}
              <p className="text-base font-bold text-teal-800 pt-2">
                {t("scheduledLabel")}: {r.scheduled_for.replace("T", " • ")}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
