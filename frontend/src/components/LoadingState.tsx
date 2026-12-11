import React from "react";
import { Loader2 } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";

export const LoadingState: React.FC<{ label?: string }> = ({ label }) => {
  const { t } = useLanguage();
  return (
    <div className="flex flex-col items-center justify-center py-12 text-slate-600 gap-3">
      <Loader2 className="w-8 h-8 animate-spin text-teal-700" />
      <p className="text-lg font-medium">{label || t("loadingText")}</p>
    </div>
  );
};
