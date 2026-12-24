import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { authApi } from "../services/api";

const AuthContext = createContext(null);

function readStoredSession() {
  try {
    const raw = localStorage.getItem("shopwise-session");
    return raw ? JSON.parse(raw) : null;
  } catch {
    localStorage.removeItem("shopwise-session");
    return null;
  }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(readStoredSession);
  const [checking, setChecking] = useState(() => Boolean(readStoredSession()?.token));

  useEffect(() => {
    if (!session?.token) {
      setChecking(false);
      return;
    }
    let active = true;
    authApi
      .me(session.token)
      .then(({ user }) => {
        if (!active) return;
        const next = { ...session, user };
        setSession(next);
        localStorage.setItem("shopwise-session", JSON.stringify(next));
      })
      .catch((error) => {
        if (!active) return;
        // Only clear session when token is rejected; keep session during outages (503/network).
        if (error?.status === 401 || error?.status === 403) {
          localStorage.removeItem("shopwise-session");
          setSession(null);
        }
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function signIn(credentials) {
    const next = await authApi.login(credentials);
    localStorage.setItem("shopwise-session", JSON.stringify(next));
    setSession(next);
  }

  async function signUp(details) {
    const next = await authApi.register(details);
    localStorage.setItem("shopwise-session", JSON.stringify(next));
    setSession(next);
  }

  function signOut() {
    localStorage.removeItem("shopwise-session");
    setSession(null);
  }

  const value = useMemo(() => ({ session, checking, signIn, signUp, signOut }), [session, checking]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
