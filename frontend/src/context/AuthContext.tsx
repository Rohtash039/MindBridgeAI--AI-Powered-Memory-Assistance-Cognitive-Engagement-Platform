import React, { createContext, useContext, useEffect, useState } from "react";
import type { AuthUser, TokenResponse } from "../types";

interface AuthContextValue {
  token: string | null;
  user: AuthUser | null;
  loginWithToken: (data: TokenResponse) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function isJwtExpired(token: string | null): boolean {
  if (!token) return true;
  const parts = token.split(".");
  if (parts.length !== 3) return false; // allow synthetic/non-JWT test tokens
  try {
    const payload = JSON.parse(atob(parts[1].replace(/-/g, "+").replace(/_/g, "/")));
    if (typeof payload?.exp === "number") {
      return payload.exp * 1000 <= Date.now();
    }
    return false;
  } catch {
    return false;
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [token, setToken] = useState<string | null>(() => {
    const stored =
      typeof localStorage?.getItem === "function" ? localStorage.getItem("dc_token") : null;
    if (stored && isJwtExpired(stored)) {
      if (typeof localStorage?.removeItem === "function") {
        localStorage.removeItem("dc_token");
        localStorage.removeItem("dc_user");
      }
      return null;
    }
    return stored;
  });
  const [user, setUser] = useState<AuthUser | null>(() => {
    const storedToken =
      typeof localStorage?.getItem === "function" ? localStorage.getItem("dc_token") : null;
    if (!storedToken || isJwtExpired(storedToken)) return null;
    const raw =
      typeof localStorage?.getItem === "function" ? localStorage.getItem("dc_user") : null;
    if (!raw) return null;
    try {
      return JSON.parse(raw) as AuthUser;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    if (typeof localStorage?.setItem !== "function") return;
    if (token) {
      localStorage.setItem("dc_token", token);
    } else {
      localStorage.removeItem("dc_token");
    }
  }, [token]);

  useEffect(() => {
    if (typeof localStorage?.setItem !== "function") return;
    if (user) {
      localStorage.setItem("dc_user", JSON.stringify(user));
    } else {
      localStorage.removeItem("dc_user");
    }
  }, [user]);

  const loginWithToken = (data: TokenResponse) => {
    setToken(data.access_token);
    setUser(data.user);
    const savedLocalLang =
      typeof localStorage?.getItem === "function" ? localStorage.getItem("dc_lang") : null;
    if (!savedLocalLang && data.user?.preferred_language && typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("mindbridge:language-sync", {
          detail: data.user.preferred_language,
        })
      );
    }
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    if (typeof localStorage?.removeItem === "function") {
      localStorage.removeItem("dc_token");
      localStorage.removeItem("dc_user");
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleExpired = () => {
      setToken(null);
      setUser(null);
    };
    window.addEventListener("mindbridge:auth-expired", handleExpired);
    return () => window.removeEventListener("mindbridge:auth-expired", handleExpired);
  }, []);

  return (
    <AuthContext.Provider value={{ token, user, loginWithToken, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
