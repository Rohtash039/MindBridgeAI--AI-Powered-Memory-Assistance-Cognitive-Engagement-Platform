import React, { useCallback, useEffect, useState } from "react";
import { Pencil, Plus, Users } from "lucide-react";
import { patientsApi } from "../../services/api";
import type { Patient } from "../../types";
import { LANGUAGE_CATALOG } from "../../utils/translations";
import { LoadingState } from "../../components/LoadingState";
import { ErrorState } from "../../components/ErrorState";
import { DemoProfileNotice } from "../../components/DemoProfileNotice";

export const PatientManagementPage: React.FC = () => {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [form, setForm] = useState({
    full_name: "",
    patient_code: "",
    pin: "",
    age: 72,
    preferred_language: "en",
    region: "Assam (NER)",
    interests: "Gardening, Folk Music",
    emergency_contact_phone: "",
    comfort_notes: "",
  });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({
    full_name: "",
    age: 72,
    preferred_language: "en",
    region: "",
    interests: "",
    comfort_notes: "",
    new_pin: "",
  });
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const list = await patientsApi.list();
      setPatients(list);
    } catch {
      setLoadError("Unable to load patient profiles right now.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      await patientsApi.create({
        ...form,
        interests: form.interests
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      });
      setForm({
        full_name: "",
        patient_code: "",
        pin: "",
        age: 72,
        preferred_language: "en",
        region: "Assam (NER)",
        interests: "",
        emergency_contact_phone: "",
        comfort_notes: "",
      });
      await load();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: { message?: string } } } })?.response
          ?.data?.error?.message || "Failed to create patient profile.";
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (p: Patient) => {
    setEditingId(p.id);
    setEditError("");
    setEditForm({
      full_name: p.full_name,
      age: p.age,
      preferred_language: p.preferred_language || "en",
      region: p.region || "",
      interests: p.interests.join(", "),
      comfort_notes: p.comfort_notes || "",
      new_pin: "",
    });
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId) return;
    setEditError("");
    if (editForm.new_pin.trim() && !/^\d{4,12}$/.test(editForm.new_pin.trim())) {
      setEditError("New PIN must be 4 to 12 digits.");
      return;
    }
    setEditSaving(true);
    try {
      const payload: Record<string, unknown> = {
        full_name: editForm.full_name.trim(),
        age: editForm.age,
        preferred_language: editForm.preferred_language,
        region: editForm.region.trim(),
        interests: editForm.interests
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        comfort_notes: editForm.comfort_notes.trim(),
      };
      if (editForm.new_pin.trim()) {
        payload.new_pin = editForm.new_pin.trim();
      }
      await patientsApi.update(editingId, payload);
      setEditingId(null);
      await load();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: { message?: string } } } })?.response
          ?.data?.error?.message || "Failed to update patient profile.";
      setEditError(msg);
    } finally {
      setEditSaving(false);
    }
  };

  if (loading) return <LoadingState />;
  if (loadError) return <ErrorState message={loadError} onRetry={load} />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <Users className="w-6 h-6 text-indigo-700" />
          <span>Patient Management</span>
        </h1>
        <p className="text-sm text-slate-600">
          Sensitive contact and comfort notes are encrypted at rest using AES-256-GCM; PINs use Argon2id.
        </p>
      </div>

      <form
        onSubmit={handleCreate}
        className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm space-y-4"
      >
        <h2 className="font-bold text-lg text-slate-900 flex items-center gap-2">
          <Plus className="w-5 h-5 text-indigo-700" />
          <span>Add Patient Profile</span>
        </h2>
        {error && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-sm text-rose-900">
            {error}
          </div>
        )}
        <div className="grid sm:grid-cols-3 gap-4">
          <input
            required
            aria-label="Full Name"
            placeholder="Full Name"
            value={form.full_name}
            onChange={(e) => setForm({ ...form, full_name: e.target.value })}
            className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
          />
          <input
            required
            aria-label="Patient ID"
            placeholder="Patient ID (e.g. NER202)"
            value={form.patient_code}
            onChange={(e) => setForm({ ...form, patient_code: e.target.value })}
            className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm uppercase"
          />
          <input
            required
            aria-label="PIN"
            placeholder="4-6 digit PIN"
            pattern="\d{4,12}"
            value={form.pin}
            onChange={(e) => setForm({ ...form, pin: e.target.value })}
            className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
          />
          <input
            type="number"
            aria-label="Age"
            min={50}
            max={120}
            value={form.age}
            onChange={(e) => setForm({ ...form, age: Number(e.target.value) })}
            className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
          />
          <select
            aria-label="Preferred Language"
            value={form.preferred_language}
            onChange={(e) => setForm({ ...form, preferred_language: e.target.value })}
            className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
          >
            {LANGUAGE_CATALOG.map((item) => (
              <option key={item.code} value={item.code}>
                {item.name} ({item.nativeName})
              </option>
            ))}
          </select>
          <input
            aria-label="Region"
            placeholder="Region (e.g. Assam, NER)"
            value={form.region}
            onChange={(e) => setForm({ ...form, region: e.target.value })}
            className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
          />
          <input
            aria-label="Interests"
            placeholder="Interests (comma-separated)"
            value={form.interests}
            onChange={(e) => setForm({ ...form, interests: e.target.value })}
            className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
          />
          <input
            aria-label="Emergency Contact"
            placeholder="Emergency Contact (AES-256 encrypted)"
            value={form.emergency_contact_phone}
            onChange={(e) =>
              setForm({ ...form, emergency_contact_phone: e.target.value })
            }
            className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
          />
          <input
            aria-label="Comfort Notes"
            placeholder="Comfort Notes (AES-256 encrypted)"
            value={form.comfort_notes}
            onChange={(e) => setForm({ ...form, comfort_notes: e.target.value })}
            className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2.5 rounded-xl bg-indigo-700 text-white font-semibold text-sm hover:bg-indigo-800 disabled:opacity-60"
        >
          {saving ? "Creating..." : "Create Patient Profile"}
        </button>
      </form>

      <DemoProfileNotice show={patients.some((p) => Boolean(p.is_synthetic_demo))} />

      {patients.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center text-slate-600 text-sm">
          No patient profiles provisioned yet. Create a patient profile above to get started.
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {patients.map((p) => (
            <div
              key={p.id}
              className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-bold text-lg text-slate-900">{p.full_name}</h3>
                <div className="flex items-center gap-1.5">
                  {p.is_synthetic_demo && (
                    <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-bold">
                      Demo Profile
                    </span>
                  )}
                  <span className="px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-800 text-xs font-bold">
                    {p.patient_code}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      editingId === p.id ? setEditingId(null) : startEdit(p)
                    }
                    className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    aria-label={`Edit ${p.full_name}`}
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <p className="text-sm text-slate-600">
                Age {p.age} • {p.region} • Language: {p.preferred_language.toUpperCase()}
              </p>
              {p.interests.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {p.interests.map((int) => (
                    <span
                      key={int}
                      className="px-2 py-0.5 rounded-md bg-slate-100 text-xs text-slate-700"
                    >
                      {int}
                    </span>
                  ))}
                </div>
              )}
              {p.comfort_notes && (
                <p className="text-xs text-slate-500 pt-1">Note: {p.comfort_notes}</p>
              )}

              {editingId === p.id && (
                <form
                  onSubmit={handleUpdate}
                  className="pt-3 mt-2 border-t border-slate-100 space-y-3"
                >
                  {editError && (
                    <div className="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-lg p-2">
                      {editError}
                    </div>
                  )}
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    <input
                      aria-label="Edit Full Name"
                      value={editForm.full_name}
                      onChange={(e) =>
                        setEditForm({ ...editForm, full_name: e.target.value })
                      }
                      className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                    <input
                      type="number"
                      aria-label="Edit Age"
                      min={50}
                      max={120}
                      value={editForm.age}
                      onChange={(e) =>
                        setEditForm({ ...editForm, age: Number(e.target.value) })
                      }
                      className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                    <select
                      aria-label="Edit Language"
                      value={editForm.preferred_language}
                      onChange={(e) =>
                        setEditForm({
                          ...editForm,
                          preferred_language: e.target.value,
                        })
                      }
                      className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    >
                      {LANGUAGE_CATALOG.map((item) => (
                        <option key={item.code} value={item.code}>
                          {item.name} ({item.nativeName})
                        </option>
                      ))}
                    </select>
                    <input
                      aria-label="Reset PIN"
                      placeholder="New PIN (optional, 4+ digits)"
                      value={editForm.new_pin}
                      onChange={(e) =>
                        setEditForm({ ...editForm, new_pin: e.target.value })
                      }
                      className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <input
                    aria-label="Edit Comfort Notes"
                    placeholder="Comfort Notes"
                    value={editForm.comfort_notes}
                    onChange={(e) =>
                      setEditForm({ ...editForm, comfort_notes: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      disabled={editSaving}
                      className="px-4 py-1.5 rounded-lg bg-indigo-700 text-white text-xs font-bold hover:bg-indigo-800 disabled:opacity-60"
                    >
                      {editSaving ? "Saving..." : "Save Changes"}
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
    </div>
  );
};
