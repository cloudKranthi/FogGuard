import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { api, getToken } from './api/client.js';
import { Spinner } from './components/ui.jsx';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  // status: 'loading' | 'in' | 'out'
  const [state, setState] = useState({ status: getToken() ? 'loading' : 'out', user: null, expired: false });

  useEffect(() => {
    if (!getToken()) return;
    api.me()
      .then((user) => setState({ status: 'in', user, expired: false }))
      .catch(() => {
        api.logout();
        setState({ status: 'out', user: null, expired: false });
      });
  }, []);

  useEffect(() => {
    const onExpired = () => setState({ status: 'out', user: null, expired: true });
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

  return <AuthContext.Provider value={{ ...state, login, register, logout, clearSignedOut }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

/** Wraps screens that need a signed-in user (saved trips, alerts). */
export function RequireAuth({ children }) {
  const { status, signedOut } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <div className="page"><Spinner label="Checking your session" /></div>;
  if (status === 'out' && signedOut) return <Navigate to="/" replace />;
  if (status === 'out') {
    const next = location.pathname + location.search;
    return <Navigate to={`/login?${new URLSearchParams({ next })}`} replace />;
  }
  return children;
}
