import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  clearSession,
  getSession,
  login,
  logout,
  readSession,
  recoverPassword,
  register,
  resetPassword,
  type AuthSession,
} from '../services/auth-service.ts';

export type AuthContextValue = {
  session: AuthSession | null;
  ready: boolean;
  login: typeof login;
  register: typeof register;
  logout: typeof logout;
  recoverPassword: typeof recoverPassword;
  resetPassword: typeof resetPassword;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(() => readSession());
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const sync = () => {
      setSession(getSession());
      setReady(true);
    };
    sync();
    window.addEventListener('osb-auth-change', sync);
    return () => window.removeEventListener('osb-auth-change', sync);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      ready,
      login: async (input) => {
        const result = await login(input);
        setSession(getSession());
        return result;
      },
      register: async (input) => {
        const result = await register(input);
        setSession(getSession());
        return result;
      },
      logout: async () => {
        await logout();
        setSession(null);
      },
      recoverPassword: async (input) => recoverPassword(input),
      resetPassword: async (input) => {
        const result = await resetPassword(input);
        setSession(getSession());
        return result;
      },
    }),
    [ready, session],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth requires AuthProvider');
  return context;
}

export const clearAuth = clearSession;
