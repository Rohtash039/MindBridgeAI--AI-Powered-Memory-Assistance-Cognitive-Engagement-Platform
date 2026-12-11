import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { SupportedLanguage } from "../types";
import { authApi } from "../services/api";
import {
  isSupportedLanguage,
  TRANSLATIONS,
  type TranslationKeys,
} from "../utils/translations";

interface LanguageContextValue {
  language: SupportedLanguage;
  setLanguage: (lang: SupportedLanguage) => void;
  t: (key: TranslationKeys) => string;
}

const LanguageContext = createContext<LanguageContextValue | undefined>(
  undefined
);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [language, setLanguageState] = useState<SupportedLanguage>(() => {
    const saved =
      typeof localStorage?.getItem === "function"
        ? localStorage.getItem("dc_lang")
        : null;
    return isSupportedLanguage(saved) ? saved : "en";
  });

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = language;
    }
  }, [language]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onLangSync = (evt: Event) => {
      const detail = (evt as CustomEvent<string>).detail;
      if (isSupportedLanguage(detail)) {
        setLanguageState(detail);
        if (typeof localStorage?.setItem === "function") {
          localStorage.setItem("dc_lang", detail);
        }
      }
    };
    window.addEventListener("mindbridge:language-sync", onLangSync);
    return () => window.removeEventListener("mindbridge:language-sync", onLangSync);
  }, []);

  const setLanguage = useCallback((lang: SupportedLanguage) => {
    const next: SupportedLanguage = isSupportedLanguage(lang) ? lang : "en";
    setLanguageState(next);
    if (typeof localStorage?.setItem === "function") {
      localStorage.setItem("dc_lang", next);
    }
    const token =
      typeof localStorage?.getItem === "function"
        ? localStorage.getItem("dc_token")
        : null;
    if (token && typeof authApi?.updateLanguage === "function") {
      authApi.updateLanguage(next).catch(() => null);
    }
  }, []);

  const t = useCallback(
    (key: TranslationKeys) => {
      return TRANSLATIONS[language]?.[key] || TRANSLATIONS.en[key];
    },
    [language]
  );

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useLanguage must be used inside LanguageProvider");
  return ctx;
}
