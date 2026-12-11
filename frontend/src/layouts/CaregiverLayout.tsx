import React, { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  BarChart3,
  Bell,
  BookOpenCheck,
  CheckSquare,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import type { SupportedLanguage } from "../types";
import { LANGUAGE_CATALOG } from "../utils/translations";
import { NonClinicalBanner } from "../components/NonClinicalBanner";

export const CaregiverLayout: React.FC = () => {
  const { user, logout } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { to: "/caregiver/dashboard", label: t("caregiverDashboard"), icon: LayoutDashboard },
    { to: "/caregiver/patients", label: t("caregiverPatients"), icon: Users },
    { to: "/caregiver/memories", label: t("caregiverMemories"), icon: BookOpenCheck },
    { to: "/caregiver/approvals", label: t("caregiverApprovals"), icon: CheckSquare },
    { to: "/caregiver/reminders", label: t("caregiverReminders"), icon: Bell },
    { to: "/caregiver/analytics", label: t("caregiverAnalytics"), icon: BarChart3 },
    { to: "/caregiver/settings", label: t("caregiverSettings"), icon: Settings },
  ];

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f4f8fc]">
      <NonClinicalBanner />
      <div className="flex-1 flex flex-col lg:flex-row max-w-7xl w-full mx-auto">
        <aside className="lg:w-72 bg-white border-b lg:border-b-0 lg:border-r border-sky-100 p-4 sm:p-6 flex flex-col justify-between gap-4">
          <div className="space-y-4 lg:space-y-6">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#0f2537] text-teal-300 flex items-center justify-center font-extrabold text-base">
                  MB
                </div>
                <div>
                  <div className="font-extrabold text-[#0f2537] text-base">
                    {t("appTitle")}
                  </div>
                  <div className="text-xs text-slate-600 font-medium">
                    {t("caregiverPortal")} • {user?.full_name}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen((v) => !v)}
                aria-expanded={mobileOpen}
                aria-label="Toggle caregiver navigation"
                className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-800 hover:bg-slate-100"
              >
                {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>

            <div className="flex items-center gap-2 px-3 py-2 rounded-xl border border-sky-200 bg-sky-50">
              <Globe className="w-4 h-4 text-teal-700 shrink-0" />
              <select
                aria-label={t("preferredLanguageLabel")}
                value={language}
                onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
                className="w-full bg-transparent text-xs font-bold text-[#0f2537] focus:outline-none"
              >
                {LANGUAGE_CATALOG.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.nativeName} ({item.name})
                  </option>
                ))}
              </select>
            </div>

            <nav className={`${mobileOpen ? "block" : "hidden"} lg:block space-y-1.5`}>
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-sky-500 ${
                        isActive
                          ? "bg-[#0f2537] text-white shadow-xs"
                          : "text-slate-700 hover:bg-sky-50 hover:text-[#0f2537]"
                      }`
                    }
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className={`${
              mobileOpen ? "flex" : "hidden"
            } lg:flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-800 font-semibold text-sm hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500`}
          >
            <LogOut className="w-4 h-4" />
            <span>{t("signOut")}</span>
          </button>
        </aside>

        <main className="flex-1 p-5 sm:p-8 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
