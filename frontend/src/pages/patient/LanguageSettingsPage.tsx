import React, { useEffect, useState } from "react";
import { Check, CheckCircle2, Globe, Mic, Sparkles, UserCircle2, Volume2 } from "lucide-react";
import { voiceApi } from "../../services/api";
import type { LanguageSupportInfo, VoiceStatus } from "../../types";
import { useAuth } from "../../context/AuthContext";
import { useLanguage } from "../../context/LanguageContext";
import { LANGUAGE_CATALOG } from "../../utils/translations";
import { getVoiceAvailability, speakText } from "../../utils/speech";

export const LanguageSettingsPage: React.FC = () => {
  const { user } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const [voiceStatus, setVoiceStatus] = useState<VoiceStatus | null>(null);
  const [voiceNotice, setVoiceNotice] = useState("");

  useEffect(() => {
    voiceApi
      .status()
      .then(setVoiceStatus)
      .catch(() => null);
  }, []);

  const allBackendLangs: LanguageSupportInfo[] = [
    ...(voiceStatus?.implemented_languages || []),
    ...(voiceStatus?.upcoming_ner_languages || []),
  ];
  const externalVoiceReady = Boolean(
    voiceStatus?.bhashini_configured || voiceStatus?.ai4bharat_configured
  );
  const activeMeta =
    LANGUAGE_CATALOG.find((item) => item.code === language) || LANGUAGE_CATALOG[0];
  const activeVoice = getVoiceAvailability(language, externalVoiceReady);

  const handleTestVoice = () => {
    setVoiceNotice("");
    const ok = speakText(activeMeta.sampleGreeting, language);
    if (!ok) {
      setVoiceNotice(t("voiceUnavailableNotice"));
    }
  };

  return (
    <div className="space-y-8">
      {user && (
        <section className="rounded-3xl bg-white border border-stone-200 p-6 shadow-sm space-y-4">
          <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <UserCircle2 className="w-7 h-7 text-teal-700" />
            <span>{t("profileTitle")}</span>
          </h2>
          <div className="grid sm:grid-cols-3 gap-4 text-base">
            <div className="rounded-2xl bg-stone-50 border border-stone-200 p-4">
              <div className="text-sm font-semibold text-slate-600">{t("fullNameLabel")}</div>
              <div className="text-xl font-bold text-slate-900 mt-1">{user.full_name}</div>
            </div>
            <div className="rounded-2xl bg-stone-50 border border-stone-200 p-4">
              <div className="text-sm font-semibold text-slate-600">{t("patientIdLabel")}</div>
              <div className="text-xl font-bold text-teal-800 mt-1">
                {user.patient_code || "Provisioned"}
              </div>
            </div>
            <div className="rounded-2xl bg-stone-50 border border-stone-200 p-4">
              <div className="text-sm font-semibold text-slate-600">
                {t("preferredLanguageLabel")}
              </div>
              <div className="text-xl font-bold text-slate-900 mt-1">
                {activeMeta.nativeName} ({activeMeta.name})
              </div>
            </div>
          </div>
          <p className="text-sm text-slate-600">{t("profileManagedNote")}</p>
        </section>
      )}

      <section className="rounded-3xl bg-white border border-stone-200 p-6 shadow-sm space-y-5">
        <h2 className="text-3xl font-bold text-slate-900 flex items-center gap-2">
          <Globe className="w-8 h-8 text-teal-700" />
          <span>{t("languageSettingsTitle")}</span>
        </h2>
        <p className="text-base text-slate-700">{t("languageSettingsDesc")}</p>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {LANGUAGE_CATALOG.map((item) => {
            const isSelected = language === item.code;
            const info = allBackendLangs.find((b) => b.code === item.code);
            const localVoice = getVoiceAvailability(item.code, externalVoiceReady);
            const hasVoice =
              info ? info.voice_tts_supported || localVoice.ttsSupported : localVoice.ttsSupported;
            return (
              <button
                key={item.code}
                type="button"
                onClick={() => {
                  setVoiceNotice("");
                  setLanguage(item.code);
                }}
                className={`p-5 rounded-2xl border-2 text-left flex flex-col justify-between gap-3 focus:outline-none focus:ring-2 focus:ring-teal-600 ${
                  isSelected
                    ? "border-teal-700 bg-teal-50 shadow-xs"
                    : "border-stone-200 bg-white hover:bg-stone-50"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xl font-extrabold text-slate-900">
                      {item.nativeName}
                    </div>
                    <div className="text-sm font-semibold text-slate-700">
                      {item.name} • {item.region}
                    </div>
                  </div>
                  {isSelected && <Check className="w-6 h-6 text-teal-700 shrink-0" />}
                </div>

                <div className="text-sm text-teal-900 font-medium">
                  &ldquo;{item.sampleGreeting}&rdquo;
                </div>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 font-semibold">
                    {t("statusFullUI")}
                  </span>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-sky-100 text-sky-900 font-semibold">
                    {t("statusFullRAG")}
                  </span>
                  {hasVoice ? (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-teal-100 text-teal-900 font-semibold">
                      {t("statusVoiceOutput")}
                    </span>
                  ) : (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-semibold">
                      {t("statusPartialSupport")}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-4 pt-2">
          <button
            type="button"
            onClick={handleTestVoice}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-teal-700 text-white font-bold hover:bg-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
          >
            <Volume2 className="w-5 h-5" />
            <span>{t("testVoiceButton")}</span>
          </button>
          <span className="text-sm font-medium text-slate-600">
            Locale: <strong>{activeVoice.locale}</strong> •{" "}
            {activeVoice.ttsSupported
              ? t("statusVoiceOutput")
              : t("statusConfigRequired")}
          </span>
        </div>

        {voiceNotice && (
          <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 text-sm text-amber-950">
            {voiceNotice}
          </div>
        )}
      </section>

      <section className="rounded-3xl bg-white border border-stone-200 p-6 shadow-sm space-y-4">
        <h3 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <Sparkles className="w-6 h-6 text-teal-700" />
          <span>{t("languageStatusMatrixTitle")}</span>
        </h3>
        <p className="text-sm text-slate-700">{t("languageStatusMatrixDesc")}</p>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-slate-700">
                <th className="py-2.5 pr-4">Language</th>
                <th className="py-2.5 pr-4">{t("statusFullUI")}</th>
                <th className="py-2.5 pr-4">{t("statusFullAI")}</th>
                <th className="py-2.5 pr-4">{t("statusFullRAG")}</th>
                <th className="py-2.5 pr-4">{t("statusVoiceInput")}</th>
                <th className="py-2.5 pr-4">{t("statusVoiceOutput")}</th>
              </tr>
            </thead>
            <tbody>
              {LANGUAGE_CATALOG.map((item) => {
                const info = allBackendLangs.find((b) => b.code === item.code);
                const localVoice = getVoiceAvailability(item.code, externalVoiceReady);
                const sttOk = info?.voice_stt_supported ?? localVoice.sttSupported;
                const ttsOk = info?.voice_tts_supported ?? localVoice.ttsSupported;
                const aiOk = info?.ai_supported ?? true;
                return (
                  <tr key={item.code} className="border-b border-slate-100">
                    <td className="py-3 pr-4 font-bold text-slate-900">
                      {item.nativeName} <span className="font-normal text-slate-600">({item.name})</span>
                    </td>
                    <td className="py-3 pr-4">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-900">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {t("statusFullUI")}
                      </span>
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          aiOk
                            ? "bg-emerald-100 text-emerald-900"
                            : "bg-amber-100 text-amber-900"
                        }`}
                      >
                        {aiOk ? t("statusFullAI") : t("statusConfigRequired")}
                      </span>
                    </td>
                    <td className="py-3 pr-4">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-100 text-sky-900">
                        {t("statusFullRAG")}
                      </span>
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          sttOk
                            ? "bg-teal-100 text-teal-900"
                            : "bg-amber-100 text-amber-900"
                        }`}
                      >
                        <Mic className="w-3 h-3" />
                        {sttOk ? t("statusVoiceInput") : t("statusConfigRequired")}
                      </span>
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          ttsOk
                            ? "bg-teal-100 text-teal-900"
                            : "bg-amber-100 text-amber-900"
                        }`}
                      >
                        <Volume2 className="w-3 h-3" />
                        {ttsOk ? t("statusVoiceOutput") : t("statusConfigRequired")}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
