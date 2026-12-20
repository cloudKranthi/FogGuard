import { useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { USE_MOCK } from '../api/client.js';
import { ErrorBox } from '../components/ui.jsx';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Login() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { status, expired, login, register } = useAuth();
  const [mode, setMode] = useState(params.get('mode') === 'register' ? 'register' : 'login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [formError, setFormError] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  // Only allow redirects inside this app.
  const rawNext = params.get('next') || '/trips';
  const next = rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : '/trips';

  if (status === 'in') return <Navigate to={next} replace />;

  const isRegister = mode === 'register';

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    if (isRegister && !name.trim()) return setFormError('Enter your name.');
    if (!EMAIL_RE.test(email.trim())) return setFormError('Enter a valid email address.');
    if (!password) return setFormError('Enter your password.');
    if (isRegister && (password.length < 8 || password.length > 72)) return setFormError('Password must be 8 to 72 characters.');
    setFormError('');
    setBusy(true);
    try {
      if (isRegister) await register(name.trim(), email.trim(), password);
      else await login(email.trim(), password);
      navigate(next, { replace: true });
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  };

  const switchMode = (m) => { setMode(m); setFormError(''); setError(null); };

  return (
    <div className="page auth-page">
      <form className="card form auth-card" onSubmit={submit} noValidate>
        <div className="seg-toggle" role="group" aria-label="Sign in or create an account">
          <button type="button" className={!isRegister ? 'on' : ''} onClick={() => switchMode('login')}>Sign in</button>
          <button type="button" className={isRegister ? 'on' : ''} onClick={() => switchMode('register')}>Create account</button>
        </div>
        <h1>{isRegister ? 'Create your FogGuard account' : 'Sign in to FogGuard'}</h1>
        <p className="muted small">
          An account keeps your saved trips and alerts. Assessing a route works without one.
        </p>
        {expired && <p className="field-error" role="alert">Your session ended. Sign in again to continue.</p>}
        {USE_MOCK && (
          <p className="note">Demo mode: accounts are stored only in this browser. Use any email and a test password.</p>
        )}

        {isRegister && (
          <label>
            <span>Name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={100} />
          </label>
        )}
        <label>
          <span>Email</span>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" maxLength={254} />
        </label>
        <label>
          <span>Password{isRegister && <span className="muted"> (8 to 72 characters)</span>}</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={isRegister ? 'new-password' : 'current-password'}
            maxLength={72}
          />
        </label>

        {formError && <p className="field-error" role="alert">{formError}</p>}
        {error && <ErrorBox error={error} />}

        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy ? 'Please wait…' : isRegister ? 'Create account' : 'Sign in'}
        </button>
      </form>
    </div>
  );
}
