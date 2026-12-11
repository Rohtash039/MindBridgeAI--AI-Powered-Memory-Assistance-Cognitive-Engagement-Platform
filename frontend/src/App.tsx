import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { LanguageProvider } from "./context/LanguageContext";
import { LandingPage } from "./pages/LandingPage";
import { PatientLoginPage } from "./pages/patient/PatientLoginPage";
import { PatientLayout } from "./layouts/PatientLayout";
import { PatientDashboardPage } from "./pages/patient/PatientDashboardPage";
import { AICompanionPage } from "./pages/patient/AICompanionPage";
import { MemoryAssistantPage } from "./pages/patient/MemoryAssistantPage";
import { CognitiveGamesPage } from "./pages/patient/CognitiveGamesPage";
import { GamePlayPage } from "./pages/patient/GamePlayPage";
import { PatientRemindersPage } from "./pages/patient/PatientRemindersPage";
import { ActivityHistoryPage } from "./pages/patient/ActivityHistoryPage";
import { LanguageSettingsPage } from "./pages/patient/LanguageSettingsPage";
import { CaregiverLoginPage } from "./pages/caregiver/CaregiverLoginPage";
import { CaregiverLayout } from "./layouts/CaregiverLayout";
import { CaregiverDashboardPage } from "./pages/caregiver/CaregiverDashboardPage";
import { PatientManagementPage } from "./pages/caregiver/PatientManagementPage";
import { MemoryManagementPage } from "./pages/caregiver/MemoryManagementPage";
import { MemoryApprovalPage } from "./pages/caregiver/MemoryApprovalPage";
import { ReminderManagementPage } from "./pages/caregiver/ReminderManagementPage";
import { ActivityAnalyticsPage } from "./pages/caregiver/ActivityAnalyticsPage";
import { CaregiverSettingsPage } from "./pages/caregiver/CaregiverSettingsPage";

const RequireRole: React.FC<{
  role: "patient" | "caregiver";
  children: React.ReactNode;
}> = ({ role, children }) => {
  const { user, token } = useAuth();
  if (!token || !user) {
    return (
      <Navigate
        to={role === "patient" ? "/patient/login" : "/caregiver/login"}
        replace
      />
    );
  }
  if (user.role !== role) {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
};

export const AppRoutes: React.FC = () => (
  <Routes>
    <Route path="/" element={<LandingPage />} />
    <Route path="/patient/login" element={<PatientLoginPage />} />
    <Route path="/caregiver/login" element={<CaregiverLoginPage />} />

    <Route
      path="/patient"
      element={
        <RequireRole role="patient">
          <PatientLayout />
        </RequireRole>
      }
    >
      <Route index element={<Navigate to="dashboard" replace />} />
      <Route path="dashboard" element={<PatientDashboardPage />} />
      <Route path="companion" element={<AICompanionPage />} />
      <Route path="memories" element={<MemoryAssistantPage />} />
      <Route path="games" element={<CognitiveGamesPage />} />
      <Route path="games/:gameType" element={<GamePlayPage />} />
      <Route path="reminders" element={<PatientRemindersPage />} />
      <Route path="history" element={<ActivityHistoryPage />} />
      <Route path="language" element={<LanguageSettingsPage />} />
    </Route>

    <Route
      path="/caregiver"
      element={
        <RequireRole role="caregiver">
          <CaregiverLayout />
        </RequireRole>
      }
    >
      <Route index element={<Navigate to="dashboard" replace />} />
      <Route path="dashboard" element={<CaregiverDashboardPage />} />
      <Route path="patients" element={<PatientManagementPage />} />
      <Route path="memories" element={<MemoryManagementPage />} />
      <Route path="approvals" element={<MemoryApprovalPage />} />
      <Route path="reminders" element={<ReminderManagementPage />} />
      <Route path="analytics" element={<ActivityAnalyticsPage />} />
      <Route path="settings" element={<CaregiverSettingsPage />} />
    </Route>

    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>
);

export const App: React.FC = () => (
  <LanguageProvider>
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  </LanguageProvider>
);

export default App;
