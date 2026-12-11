import React from "react";
import { FlaskConical } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";

export const DemoProfileNotice: React.FC<{ show?: boolean }> = ({ show = true }) => {
  const { t } = useLanguage();
  if (!show) return null;
  return (
    <div className="rounded-2xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-950 flex items-center gap-2.5 font-medium">
      <FlaskConical className="w-4 h-4 text-indigo-700 shrink-0" />
      <span>{t("demoNotice")}</span>
    </div>
  );
};
