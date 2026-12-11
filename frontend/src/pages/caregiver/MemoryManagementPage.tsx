import React, { useCallback, useEffect, useState } from "react";
import { BookOpenCheck, Pencil, Plus, Trash2 } from "lucide-react";
import { memoriesApi, patientsApi } from "../../services/api";
import type { MemoryItem, Patient } from "../../types";
import { LANGUAGE_CATALOG } from "../../utils/translations";
import { LoadingState } from "../../components/LoadingState";
import { ErrorState } from "../../components/ErrorState";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { DemoProfileNotice } from "../../components/DemoProfileNotice";

export const MemoryManagementPage: React.FC = () => {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [patientId, setPatientId] = useState("");
  const [memories, setMemories] = useState<MemoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({
    title: "",
    description: "",
    category: "family",
    event_date: "",
    language: "en",
  });

  const [form, setForm] = useState({
    title: "",
    description: "",
    category: "family",
    related_people: "",
    event_date: "",
    language: "en",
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
      setError("Could not load patients for memory management.");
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
      setError("Could not load memories right now.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (patientId) loadMemories(patientId);
  }, [patientId, loadMemories]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientId) return;
    setError("");
    try {
      await memoriesApi.create({
        patient_id: patientId,
        title: form.title,
        description: form.description,
        category: form.category,
        related_people: form.related_people
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        event_date: form.event_date || null,
        language: form.language,
      });
      setForm({
        title: "",
        description: "",
        category: "family",
        related_people: "",
        event_date: "",
        language: "en",
      });
      await loadMemories(patientId);
    } catch {
      setError("Failed to create memory.");
    }
  };

  const handleEditSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId) return;
    setError("");
    try {
      await memoriesApi.update(editingId, {
        title: editForm.title,
        description: editForm.description,
        category: editForm.category,
        event_date: editForm.event_date || null,
        language: editForm.language,
      });
      setEditingId(null);
      await loadMemories(patientId);
    } catch {
      setError("Failed to update memory.");
    }
  };

  const confirmDelete = async () => {
    if (!deleteId) return;
    try {
      await memoriesApi.delete(deleteId);
      setDeleteId(null);
      await loadMemories(patientId);
    } catch {
      setError("Failed to delete memory.");
    }
  };

  if (loading) return <LoadingState />;
  if (error && patients.length === 0) return <ErrorState message={error} onRetry={initLoad} />;

  const selectedPatient = patients.find((p) => p.id === patientId);
  const formatStatusBadge = (m: MemoryItem) => {
    const label = m.status.charAt(0).toUpperCase() + m.status.slice(1);
    return m.is_synthetic_demo ? `${label} (Demo)` : label;
  };
  const formatIndexBadge = (m: MemoryItem) => {
    if (m.indexing_status === "indexing_failed") return "Indexing Failed";
    if (m.indexing_status === "indexed" || m.embedding_indexed) return "Indexed";
    return null;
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
            <BookOpenCheck className="w-6 h-6 text-indigo-700" />
            <span>Memory Library</span>
          </h1>
          <p className="text-sm text-slate-600">
            New memories always start in <strong>pending</strong> status until approved on the Memory Approval page.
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
          <span>Add Personal Memory (Starts as Pending)</span>
        </h2>
        <div className="grid sm:grid-cols-2 gap-4">
          <input
            required
            aria-label="Memory Title"
            placeholder="Memory Title"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
          />
          <input
            aria-label="Category"
            placeholder="Category (hobby, family, festival, travel)"
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
            className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
          />
          <input
            aria-label="Related People"
            placeholder="Related People (comma-separated)"
            value={form.related_people}
            onChange={(e) => setForm({ ...form, related_people: e.target.value })}
            className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              aria-label="Event Date"
              placeholder="Event Date (e.g. April 2018)"
              value={form.event_date}
              onChange={(e) => setForm({ ...form, event_date: e.target.value })}
              className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
            <select
              aria-label="Memory Language"
              value={form.language}
              onChange={(e) => setForm({ ...form, language: e.target.value })}
              className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            >
              {LANGUAGE_CATALOG.map((item) => (
                <option key={item.code} value={item.code}>
                  {item.name} ({item.nativeName})
                </option>
              ))}
            </select>
          </div>
        </div>
        <textarea
          required
          aria-label="Memory Description"
          rows={3}
          placeholder="Warm, accurate story description..."
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
        />
        <button
          type="submit"
          className="px-5 py-2.5 rounded-xl bg-indigo-700 text-white font-semibold text-sm hover:bg-indigo-800"
        >
          Save Memory as Pending
        </button>
      </form>

      {memories.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center text-slate-600 text-sm">
          No memories stored for this patient yet. Add a memory above to get started.
        </div>
      ) : (
        <div className="space-y-3">
          {memories.map((m) => (
            <div
              key={m.id}
              className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold text-lg text-slate-900">{m.title}</h3>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-bold uppercase ${
                        m.status === "approved"
                          ? "bg-emerald-100 text-emerald-900"
                          : m.status === "rejected"
                          ? "bg-rose-100 text-rose-900"
                          : "bg-amber-100 text-amber-900"
                      }`}
                    >
                      {formatStatusBadge(m)}
                    </span>
                    {formatIndexBadge(m) && (
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          m.indexing_status === "indexing_failed"
                            ? "bg-rose-100 text-rose-900"
                            : "bg-sky-100 text-sky-900"
                        }`}
                      >
                        {formatIndexBadge(m)}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-slate-700">{m.description}</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(editingId === m.id ? null : m.id);
                      setEditForm({
                        title: m.title,
                        description: m.description,
                        category: m.category,
                        event_date: m.event_date || "",
                        language: m.language || "en",
                      });
                    }}
                    className="p-2 rounded-xl text-slate-600 hover:bg-slate-100"
                    aria-label="Edit memory"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteId(m.id)}
                    className="p-2 rounded-xl text-rose-700 hover:bg-rose-50"
                    aria-label="Delete memory"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {editingId === m.id && (
                <form
                  onSubmit={handleEditSave}
                  className="pt-3 border-t border-slate-100 space-y-3"
                >
                  <div className="grid sm:grid-cols-3 gap-3">
                    <input
                      required
                      aria-label="Edit Memory Title"
                      value={editForm.title}
                      onChange={(e) =>
                        setEditForm({ ...editForm, title: e.target.value })
                      }
                      className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                    <input
                      aria-label="Edit Category"
                      value={editForm.category}
                      onChange={(e) =>
                        setEditForm({ ...editForm, category: e.target.value })
                      }
                      className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                    <input
                      aria-label="Edit Event Date"
                      value={editForm.event_date}
                      onChange={(e) =>
                        setEditForm({ ...editForm, event_date: e.target.value })
                      }
                      placeholder="Event date"
                      className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <textarea
                    required
                    rows={2}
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
        title="Delete Personal Memory?"
        message="This removes the memory and invalidates its vector embedding from RAG retrieval."
        confirmLabel="Delete"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
};
