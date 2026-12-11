import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, UserCheck } from "lucide-react";
import { authApi } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { NonClinicalBanner } from "../../components/NonClinicalBanner";

export const CaregiverLoginPage: React.FC = () => {
  const { user, token, loginWithToken } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<"login" | "register">("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("caregiver@dementiacare.demo");
  const [password, setPassword] = useState("CaregiverDemo123!");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (token && user?.role === "caregiver") {
      navigate("/caregiver/dashboard", { replace: true });
    }
  }, [token, user, navigate]);

  const switchMode = (nextMode: "login" | "register") => {
    setError("");
    setMode(nextMode);
    if (nextMode === "register") {
      if (email === "caregiver@dementiacare.demo") setEmail("");
      if (password === "CaregiverDemo123!") setPassword("");
    } else {
      if (!email) setEmail("caregiver@dementiacare.demo");
      if (!password) setPassword("CaregiverDemo123!");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data =
        mode === "login"
          ? await authApi.loginCaregiver({ email: email.trim(), password })
          : await authApi.registerCaregiver({
              full_name: fullName.trim(),
              email: email.trim(),
              password,
            });
      loginWithToken(data);
      navigate("/caregiver/dashboard");
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: { message?: string } } } })?.response
          ?.data?.error?.message || "Authentication failed. Check your credentials.";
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
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sky-800 font-semibold text-sm hover:underline focus:outline-none focus:ring-2 focus:ring-sky-500 rounded-lg px-1"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to MindBridge AI</span>
          </Link>

          <div className="space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-[#0f2537] text-teal-300 flex items-center justify-center shadow-xs">
              <UserCheck className="w-6 h-6" />
            </div>
            <h1 className="text-2xl font-extrabold text-[#0f2537]">
              {mode === "login" ? "Caregiver Login" : "Create Caregiver Account"}
            </h1>
            <p className="text-sm text-slate-600">
              Manage patient profiles, memory approvals, reminders, and activity analytics.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-sky-50 border border-sky-100">
            <button
              type="button"
              onClick={() => switchMode("login")}
              className={`py-2 rounded-lg text-sm font-bold focus:outline-none focus:ring-2 focus:ring-sky-500 ${
                mode === "login" ? "bg-white text-[#0f2537] shadow-xs" : "text-slate-600"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => switchMode("register")}
              className={`py-2 rounded-lg text-sm font-bold focus:outline-none focus:ring-2 focus:ring-sky-500 ${
                mode === "register"
                  ? "bg-white text-[#0f2537] shadow-xs"
                  : "text-slate-600"
              }`}
            >
              Register
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-rose-900 text-sm font-medium"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "register" && (
              <div>
                <label
                  htmlFor="cg-fullname"
                  className="block text-sm font-bold text-slate-800 mb-1"
                >
                  Full Name
                </label>
                <input
                  id="cg-fullname"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                  placeholder="Caregiver Full Name"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-base focus:border-[#0f2537] focus:ring-2 focus:ring-sky-500 focus:outline-none"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="cg-email"
                className="block text-sm font-bold text-slate-800 mb-1"
              >
                Email Address
              </label>
              <input
                id="cg-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="caregiver@example.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-base focus:border-[#0f2537] focus:ring-2 focus:ring-sky-500 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="cg-password"
                className="block text-sm font-bold text-slate-800 mb-1"
              >
                Password
              </label>
              <input
                id="cg-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={8}
                placeholder="Minimum 8 characters"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-base focus:border-[#0f2537] focus:ring-2 focus:ring-sky-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-[#0f2537] text-white font-bold text-base hover:bg-slate-800 disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-sky-500"
            >
              {loading
                ? "Please wait..."
                : mode === "login"
                ? "Login to Caregiver Studio"
                : "Create Account"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
