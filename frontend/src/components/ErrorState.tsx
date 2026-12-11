import React from "react";
import { AlertCircle } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";

export const ErrorState: React.FC<{
  message: string;
  onRetry?: () => void;
}> = ({ message, onRetry }) => {
  const { t } = useLanguage();
  return (
    <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-rose-900 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
      <div className="flex items-start gap-3">
        <AlertCircle className="w-6 h-6 text-rose-700 shrink-0 mt-0.5" />
        <p className="text-base font-medium">{message}</p>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="px-4 py-2 rounded-xl bg-rose-700 text-white font-semibold hover:bg-rose-800 shrink-0"
        >
          {t("tryAgain")}
        </button>
      )}
    </div>
  );
};
