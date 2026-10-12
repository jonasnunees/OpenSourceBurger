import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { saveCoupon } from '../services/coupon-service';
import type { ReactNode } from 'react';
import {
  getSession,
  getAuthToken,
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
  authError: string;
  getToken: typeof getAuthToken;
  login: typeof login;
  register: typeof register;
  logout: typeof logout;
  recoverPassword: typeof recoverPassword;
  resetPassword: typeof resetPassword;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [ready, setReady] = useState(false);
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    let active = true;
    const sync = async () => {
      try {
        const next = await getSession();
        if (active) {
          setSession(next);
          if (!next) {
            try {
              saveCoupon(null);
            } catch {
              /* Preserve customer drafts if storage fails. */
            }
          }
          setAuthError('');
        }
      } catch (error) {
        if (active) {
          setAuthError(
            error instanceof Error ? error.message : 'Não foi possível verificar sua sessão.',
          );
        }
      } finally {
        if (active) setReady(true);
      }
    };
    const expired = () => {
      setSession(null);
      try {
        saveCoupon(null);
      } catch {
        /* Preserve customer drafts if storage fails. */
      }
      setAuthError('Sua sessão expirou. Entre novamente para continuar o pedido.');
      const path = window.location.hash.replace(/^#/, '').split(/[?#]/, 1)[0] || '/';
      if (
        [
          '/minha-conta',
          '/meus-dados',
          '/programa-fidelidade',
          '/enderecos',
          '/meus-pedidos',
          '/meus-cupons',
          '/editar-endereco',
          '/finalizar-pedido',
          '/finalizar-pedido-entrega',
          '/pedido-confirmado',
        ].includes(path)
      ) {
        window.location.hash = `/login?redirect=${encodeURIComponent(path)}`;
      }
    };
    void sync();
    window.addEventListener('osb-auth-change', sync);
    window.addEventListener('focus', sync);
    window.addEventListener('storage', sync);
    window.addEventListener('osb-auth-expired', expired);
    return () => {
      active = false;
      window.removeEventListener('osb-auth-change', sync);
      window.removeEventListener('focus', sync);
      window.removeEventListener('storage', sync);
      window.removeEventListener('osb-auth-expired', expired);
    };
  }, []);

  const getToken = useCallback(() => getAuthToken(), []);
  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      ready,
      authError,
      getToken,
      login: async (input) => {
        const result = await login(input);
        setSession(result);
        setAuthError('');
        return result;
      },
      register: async (input) => {
        const result = await register(input);
        setSession(result);
        setAuthError('');
        return result;
      },
      logout: async () => {
        const result = await logout();
        setSession(null);
        try {
          saveCoupon(null);
        } catch {
          /* Preserve customer drafts if storage fails. */
        }
        setAuthError('');
        return result;
      },
      recoverPassword: async (input) => recoverPassword(input),
      resetPassword: async (input) => {
        const result = await resetPassword(input);
        const current = await readSession();
        setSession(current);
        return result;
      },
    }),
    [authError, getToken, ready, session],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth requires AuthProvider');
  return context;
}
