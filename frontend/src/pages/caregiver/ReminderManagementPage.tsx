import React, { useCallback, useEffect, useState } from "react";
import { Bell, Pencil, Plus, Trash2 } from "lucide-react";
import { patientsApi, remindersApi } from "../../services/api";
import type { Patient, ReminderItem } from "../../types";
import { LoadingState } from "../../components/LoadingState";
import { ErrorState } from "../../components/ErrorState";
import { ConfirmDialog } from "../../components/ConfirmDialog";

function defaultDateTimeLocal(): string {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 16);
}

export const ReminderManagementPage: React.FC = () => {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [patientId, setPatientId] = useState("");
  const [reminders, setReminders] = useState<ReminderItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({
    title: "",
    description: "",
    category: "daily_routine",
    scheduled_for: "",
    recurrence: "daily",
  });

  const [form, setForm] = useState({
    title: "",
    description: "",
    category: "daily_routine",
    scheduled_for: defaultDateTimeLocal(),
    recurrence: "daily",
  });

  const initLoad = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const list = await patientsApi.list();
      setPatients(list);
      if (list.length > 0) setPatientId(list[0].id);
      else setLoading(false);
    } catch {
      setError("Could not load patient reminder lists.");
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    initLoad();
  }, [initLoad]);

  const loadReminders = useCallback(async (pid: string) => {
    if (!pid) return;
    setLoading(true);
    setError("");
    try {
      const data = await remindersApi.list(pid);
      setReminders(data);
    } catch {
      setError("Could not load reminders right now.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (patientId) loadReminders(patientId);
  }, [patientId, loadReminders]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientId) return;
    setError("");
    try {
      await remindersApi.create({ ...form, patient_id: patientId });
      setForm({
        title: "",
        description: "",
        category: "daily_routine",
        scheduled_for: defaultDateTimeLocal(),
        recurrence: "daily",
      });
      await loadReminders(patientId);
    } catch {
      setError("Failed to create reminder.");
    }
  };

  const handleEditSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId) return;
    setError("");
    try {
      await remindersApi.update(editingId, editForm);
      setEditingId(null);
      await loadReminders(patientId);
    } catch {
      setError("Failed to update reminder.");
    }
  };

  const toggleActive = async (item: ReminderItem) => {
    setError("");
    try {
      await remindersApi.update(item.id, { is_active: !item.is_active });
      await loadReminders(patientId);
    } catch {
      setError("Failed to toggle reminder status.");
    }
  };

  const confirmDelete = async () => {
    if (!deleteId) return;
    setError("");
    try {
      await remindersApi.delete(deleteId);
      setDeleteId(null);
      await loadReminders(patientId);
    } catch {
      setError("Failed to delete reminder.");
    }
  };

  if (loading) return <LoadingState />;
  if (error && patients.length === 0) return <ErrorState message={error} onRetry={initLoad} />;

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
            <Bell className="w-6 h-6 text-indigo-700" />
            <span>Reminder Management</span>
          </h1>
          <p className="text-sm text-slate-600">
            Strictly caregiver-controlled. AI agents have read-only access and can never mutate reminders.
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

      <form
        onSubmit={handleCreate}
        className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm space-y-4"
      >
        <h2 className="font-bold text-lg text-slate-900 flex items-center gap-2">
          <Plus className="w-5 h-5 text-indigo-700" />
          <span>Create Caregiver Reminder</span>
        </h2>
        <div className="grid sm:grid-cols-2 gap-4">
          <input
            required
            aria-label="Reminder Title"
            placeholder="Reminder Title"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
          />
          <input
            type="datetime-local"
            aria-label="Scheduled For"
            required
            value={form.scheduled_for}
            onChange={(e) => setForm({ ...form, scheduled_for: e.target.value })}
            className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
          />
          <select
            aria-label="Reminder Category"
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
            className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
          >
            <option value="daily_routine">Daily Routine</option>
            <option value="hydration">Hydration</option>
            <option value="social">Social / Family Call</option>
            <option value="medication_note">Caregiver Note</option>
            <option value="other">Other</option>
          </select>
          <select
            aria-label="Recurrence"
            value={form.recurrence}
            onChange={(e) => setForm({ ...form, recurrence: e.target.value })}
            className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
          >
            <option value="once">Once</option>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
          </select>
        </div>
        <input
          aria-label="Reminder Description"
          placeholder="Short calm note..."
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
        />
        <button
          type="submit"
          className="px-5 py-2.5 rounded-xl bg-indigo-700 text-white font-semibold text-sm hover:bg-indigo-800"
        >
          Save Reminder
        </button>
      </form>

      {reminders.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center text-slate-600 text-sm">
          No reminders created for this patient yet.
        </div>
      ) : (
        <div className="space-y-3">
          {reminders.map((r) => (
            <div
              key={r.id}
              className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="font-bold text-slate-900">{r.title}</div>
                  {r.description && (
                    <div className="text-xs text-slate-700 mt-0.5">{r.description}</div>
                  )}
                  <div className="text-xs text-slate-600 mt-0.5">
                    {r.scheduled_for.replace("T", " • ")} • {r.recurrence} • {r.category}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleActive(r)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                      r.is_active
                        ? "bg-emerald-100 text-emerald-900"
                        : "bg-slate-200 text-slate-700"
                    }`}
                  >
                    {r.is_active ? "Active" : "Paused"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(editingId === r.id ? null : r.id);
                      setEditForm({
                        title: r.title,
                        description: r.description,
                        category: r.category,
                        scheduled_for: r.scheduled_for,
                        recurrence: r.recurrence,
                      });
                    }}
                    className="p-2 rounded-xl text-slate-600 hover:bg-slate-100"
                    aria-label="Edit reminder"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteId(r.id)}
                    className="p-2 rounded-xl text-rose-700 hover:bg-rose-50"
                    aria-label="Delete reminder"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {editingId === r.id && (
                <form
                  onSubmit={handleEditSave}
                  className="pt-3 border-t border-slate-100 space-y-3"
                >
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    <input
                      required
                      aria-label="Edit Reminder Title"
                      value={editForm.title}
                      onChange={(e) =>
                        setEditForm({ ...editForm, title: e.target.value })
                      }
                      className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                    <input
                      type="datetime-local"
                      required
                      aria-label="Edit Scheduled For"
                      value={editForm.scheduled_for}
                      onChange={(e) =>
                        setEditForm({ ...editForm, scheduled_for: e.target.value })
                      }
                      className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <input
                    aria-label="Edit Description"
                    value={editForm.description}
                    onChange={(e) =>
                      setEditForm({ ...editForm, description: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="px-4 py-1.5 rounded-lg bg-indigo-700 text-white text-xs font-bold hover:bg-indigo-800"
                    >
                      Save Update
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="px-4 py-1.5 rounded-lg border border-slate-300 text-xs font-bold text-slate-700"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete Reminder?"
        message="This permanently removes the caregiver-managed reminder from the patient's schedule."
        confirmLabel="Delete"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
};
