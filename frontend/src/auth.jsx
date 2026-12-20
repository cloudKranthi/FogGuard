import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { api, getToken } from './api/client.js';
import { Spinner, ErrorBox } from './components/ui.jsx';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  // status: 'loading' | 'in' | 'out' | 'error' (session check failed for a non-auth reason)
  const [state, setState] = useState({ status: getToken() ? 'loading' : 'out', user: null, expired: false });

  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const token = getToken();
    if (!token) return undefined;
    let cancelled = false;
    // Ignore a late answer if the user signed in or out meanwhile.
    const stale = () => cancelled || getToken() !== token;
    api.me()
      .then((user) => { if (!stale()) setState({ status: 'in', user, expired: false }); })
      .catch((e) => {
        if (stale()) return;
        if (e.status === 401 || e.status === 403) {
          api.logout();
          setState({ status: 'out', user: null, expired: true });
        } else {
          // Server unreachable or failing: keep the token and offer a retry.
          setState({ status: 'error', user: null, expired: false, error: e });
        }
      });
    return () => { cancelled = true; };
  }, [retry]);

  const retrySession = useCallback(() => {
    setState({ status: 'loading', user: null, expired: false });
    setRetry((n) => n + 1);
  }, []);

  useEffect(() => {
    const onExpired = () => {
      api.logout();
      setState({ status: 'out', user: null, expired: true });
    };
    window.addEventListener('fogguard:auth-expired', onExpired);
    return () => window.removeEventListener('fogguard:auth-expired', onExpired);
  }, []);

  const login = useCallback(async (email, password) => {
    const user = await api.login(email, password);
    setState({ status: 'in', user, expired: false });
    return user;
  }, []);

  const register = useCallback(async (name, email, password) => {
    const user = await api.register(name, email, password);
    setState({ status: 'in', user, expired: false });
    return user;
  }, []);

  const logout = useCallback(() => {
    api.logout();
    setState({ status: 'out', user: null, expired: false, signedOut: true });
  }, []);

  // Called once the app has left the protected page after a deliberate sign-out.
  const clearSignedOut = useCallback(() => setState((s) => (s.signedOut ? { ...s, signedOut: false } : s)), []);

  return <AuthContext.Provider value={{ ...state, login, register, logout, clearSignedOut, retrySession }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

/** Wraps screens that need a signed-in user (saved trips, alerts). */
export function RequireAuth({ children }) {
  const { status, signedOut, error, retrySession } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <div className="page"><Spinner label="Checking your session" /></div>;
  if (status === 'error') return <div className="page"><ErrorBox error={error} onRetry={retrySession} /></div>;
  if (status === 'out' && signedOut) return <Navigate to="/" replace />;
  if (status === 'out') {
    const next = location.pathname + location.search;
    return <Navigate to={`/login?${new URLSearchParams({ next })}`} replace />;
  }
  return children;
}
