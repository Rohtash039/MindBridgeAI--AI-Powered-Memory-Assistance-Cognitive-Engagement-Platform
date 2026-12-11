import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Eye, EyeOff, Globe, KeyRound } from "lucide-react";
import { authApi } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useLanguage } from "../../context/LanguageContext";
import type { SupportedLanguage } from "../../types";
import { LANGUAGE_CATALOG } from "../../utils/translations";
import { NonClinicalBanner } from "../../components/NonClinicalBanner";

export const PatientLoginPage: React.FC = () => {
  const { user, token, loginWithToken } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const navigate = useNavigate();

  const [patientCode, setPatientCode] = useState("NER101");
  const [pin, setPin] = useState("1234");
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (token && user?.role === "patient") {
      navigate("/patient/dashboard", { replace: true });
    }
  }, [token, user, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const cleanPin = pin.trim();
    if (!/^\d{4,12}$/.test(cleanPin)) {
      setError("Please enter a valid 4 to 12 digit numeric PIN.");
      return;
    }
    setLoading(true);
    try {
      const data = await authApi.loginPatient({
        patient_code: patientCode.trim().toUpperCase(),
        pin: cleanPin,
      });
      loginWithToken(data);
      navigate("/patient/dashboard");
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: { message?: string } } } })?.response
          ?.data?.error?.message ||
        "Could not sign in. Please check your Patient ID and PIN.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f4f8fc]">
      <NonClinicalBanner />
      <div className="flex-1 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-3xl border border-sky-200 p-8 shadow-sm space-y-6">
          <div className="flex items-center justify-between gap-2">
            <Link
              to="/"
              className="inline-flex items-center gap-2 text-teal-800 font-semibold text-sm hover:underline focus:outline-none focus:ring-2 focus:ring-teal-500 rounded-lg px-1"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{t("backToHome")}</span>
            </Link>

            <div className="flex items-center gap-1 text-xs font-bold text-[#0f2537] bg-sky-50 border border-sky-200 rounded-lg px-2 py-1">
              <Globe className="w-3.5 h-3.5 text-teal-700" />
              <select
                aria-label={t("preferredLanguageLabel")}
                value={language}
                onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
                className="bg-transparent focus:outline-none"
              >
                {LANGUAGE_CATALOG.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.nativeName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-teal-700 text-white flex items-center justify-center shadow-xs">
              <KeyRound className="w-6 h-6" />
            </div>
            <h1 className="text-3xl font-extrabold text-[#0f2537]">
              {t("patientLoginTitle")}
            </h1>
            <p className="text-base text-slate-600">{t("patientLoginSubtitle")}</p>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-rose-900 text-base font-medium"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label
                htmlFor="patient-code-input"
                className="block text-base font-bold text-slate-800 mb-2"
              >
                {t("patientIdLabel")}
              </label>
              <input
                id="patient-code-input"
                type="text"
                value={patientCode}
                onChange={(e) => setPatientCode(e.target.value)}
                required
                placeholder="e.g., NER101"
                className="w-full px-4 py-3.5 rounded-xl border border-slate-300 text-lg font-semibold uppercase focus:border-teal-700 focus:ring-2 focus:ring-teal-500 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="patient-pin-input"
                className="block text-base font-bold text-slate-800 mb-2"
              >
                PIN
              </label>
              <div className="relative">
                <input
                  id="patient-pin-input"
                  type={showPin ? "text" : "password"}
                  inputMode="numeric"
                  pattern="\d{4,12}"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  required
                  placeholder="Enter PIN"
                  className="w-full px-4 py-3.5 pr-12 rounded-xl border border-slate-300 text-lg tracking-widest focus:border-teal-700 focus:ring-2 focus:ring-teal-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPin((s) => !s)}
                  aria-label={showPin ? "Hide PIN" : "Show PIN"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-slate-600 hover:text-slate-900 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
                >
                  {showPin ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-4 rounded-2xl bg-teal-700 text-white font-bold text-lg hover:bg-teal-800 disabled:opacity-60 shadow-xs focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              {loading ? t("signingIn") : t("signInButton")}
            </button>
          </form>

          <p className="text-sm text-slate-600 text-center">
            Synthetic demo credentials pre-filled: Patient ID{" "}
            <strong>NER101</strong> / PIN <strong>1234</strong>
          </p>
        </div>
      </div>
    </div>
  );
};
