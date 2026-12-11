import React from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Bell,
  BookHeart,
  Gamepad2,
  Globe,
  History,
  Home,
  LogOut,
  MessageCircleHeart,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import type { SupportedLanguage } from "../types";
import { LANGUAGE_CATALOG } from "../utils/translations";
import { NonClinicalBanner } from "../components/NonClinicalBanner";

export const PatientLayout: React.FC = () => {
  const { user, logout } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const navigate = useNavigate();

  const navItems = [
    { to: "/patient/dashboard", label: t("navHome"), icon: Home },
    { to: "/patient/companion", label: t("navCompanion"), icon: MessageCircleHeart },
    { to: "/patient/memories", label: t("navMemories"), icon: BookHeart },
    { to: "/patient/games", label: t("navGames"), icon: Gamepad2 },
    { to: "/patient/reminders", label: t("navReminders"), icon: Bell },
    { to: "/patient/history", label: t("navHistory"), icon: History },
    { to: "/patient/language", label: t("navLanguage"), icon: Globe },
  ];

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f4f8fc]">
      <NonClinicalBanner />
      <header className="bg-white border-b border-sky-100 px-4 sm:px-8 py-4 shadow-xs">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[#0f2537] text-teal-300 flex items-center justify-center font-extrabold text-lg shadow-sm">
              MB
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-[#0f2537]">{t("appTitle")}</h1>
              <p className="text-sm text-slate-600 font-medium">
                {user?.full_name} • {t("patientIdLabel")}: {user?.patient_code}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label htmlFor="patient-header-lang" className="sr-only">
              {t("preferredLanguageLabel")}
            </label>
            <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-sky-200 bg-sky-50">
              <Globe className="w-4 h-4 text-teal-700 shrink-0" />
              <select
                id="patient-header-lang"
                aria-label={t("preferredLanguageLabel")}
                value={language}
                onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
                className="bg-transparent text-sm font-bold text-[#0f2537] focus:outline-none"
              >
                {LANGUAGE_CATALOG.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.nativeName} ({item.name})
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-800 font-semibold text-base hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              <LogOut className="w-5 h-5 text-slate-600" />
              <span>{t("signOut")}</span>
            </button>
          </div>
        </div>
      </header>

      <nav className="bg-white border-b border-sky-100 px-4 py-2.5 overflow-x-auto">
        <div className="max-w-7xl mx-auto flex items-center gap-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-2 px-4 py-2.5 rounded-xl text-base font-semibold whitespace-nowrap focus:outline-none focus:ring-2 focus:ring-teal-500 ${
                    isActive
                      ? "bg-teal-700 text-white shadow-sm"
                      : "text-slate-700 hover:bg-sky-50 hover:text-[#0f2537]"
                  }`
                }
              >
                <Icon className="w-5 h-5" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-7">
        <Outlet />
      </main>
    </div>
  );
};
