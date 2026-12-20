import { useEffect, useState } from 'react';
import { NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { api, USE_MOCK } from './api/client.js';
import { useAuth, RequireAuth } from './auth.jsx';
import Planner from './pages/Planner.jsx';
import Results from './pages/Results.jsx';
import Trips from './pages/Trips.jsx';
import TripDetail from './pages/TripDetail.jsx';
import Alerts from './pages/Alerts.jsx';
import Login from './pages/Login.jsx';

function useHealth() {
  const [health, setHealth] = useState(null);
  useEffect(() => {
    let active = true;
    const check = () => api.health()
      .then((h) => { if (active) setHealth(h); })
      .catch(() => { if (active) setHealth({ status: 'DOWN' }); });
    check();
    const timer = setInterval(check, 60000);
    return () => { active = false; clearInterval(timer); };
  }, []);
  return health;
}

function useNewAlertCount(signedIn) {
  const [count, setCount] = useState(0);
  const location = useLocation();
  useEffect(() => {
    if (!signedIn) { setCount(0); return undefined; }
    let active = true;
    const refresh = () => api.allAlerts().then((a) => { if (active) setCount(a.filter((x) => x.isNew).length); }).catch(() => {});
    refresh();
    window.addEventListener('fogguard:alerts-changed', refresh);
    return () => { active = false; window.removeEventListener('fogguard:alerts-changed', refresh); };
  }, [location.pathname, signedIn]);
  return count;
}

function StatusBanners({ health }) {
  const down = health?.status === 'DOWN';
  const mlDown = health && !down && health.ml && health.ml !== 'UP';
  const dbDown = health && !down && health.database && health.database !== 'UP';
  return (
    <div className="banners">
      {(USE_MOCK || mlDown) && (
        <div className={`banner banner-slim ${USE_MOCK ? 'banner-mock' : 'banner-info'}`} role="status">
          {USE_MOCK && <span><strong>DEMO DATA</strong> · simulated in your browser<span className="banner-detail">: routes, forecasts, accounts and alerts; no real weather</span></span>}
          {mlDown && <span><strong>Forecast only</strong> · ML model not in use<span className="banner-detail">; bands come from forecast visibility rules</span></span>}
        </div>
      )}
      {down && (
        <div className="banner banner-error">
          <strong>Server unreachable.</strong> Assessments and saved trips may not load.
        </div>
      )}
      {dbDown && (
        <div className="banner banner-error">
          <strong>Database unavailable.</strong> Saved trips and alerts may not load.
        </div>
      )}
    </div>
  );
}

function UserMenu() {
  const { status, user, logout } = useAuth();
  const navigate = useNavigate();
  if (status === 'loading' || status === 'error') return null;
  if (status === 'out') return <NavLink to="/login" className="nav-signin">Sign in</NavLink>;
  return (
    <span className="user-menu">
      <span className="user-name" title={user?.email}>{user?.name}</span>
      <button className="btn btn-link nav-signout" onClick={() => { logout(); navigate('/'); }}>Sign out</button>
    </span>
  );
}

export default function App() {
  const health = useHealth();
  const { status, signedOut, clearSignedOut } = useAuth();
  const newAlerts = useNewAlertCount(status === 'in');
  const { pathname } = useLocation();
  useEffect(() => { if (signedOut && pathname === '/') clearSignedOut(); }, [signedOut, pathname, clearSignedOut]);

  return (
    <>
      <header className="topbar">
        <NavLink to="/" className="brand" aria-label="FogGuard home">
          <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true">
            <path d="M16 2 4 7v8c0 7.5 5.1 13.4 12 15 6.9-1.6 12-7.5 12-15V7L16 2Z" fill="#123743" stroke="#67E8F9" strokeWidth="1.5" />
            <path d="M9 13h14M8 17h16M10 21h12" stroke="#67E8F9" strokeWidth="2" strokeLinecap="round" />
          </svg>
          FogGuard
        </NavLink>
        <nav>
          <NavLink to="/" end>Plan</NavLink>
          <NavLink to="/trips">Saved trips</NavLink>
          <NavLink to="/alerts">
            Alerts {newAlerts > 0 && <span className="nav-count" aria-label={`${newAlerts} new`}>{newAlerts}</span>}
          </NavLink>
          <UserMenu />
        </nav>
      </header>
      <StatusBanners health={health} />
      <main>
        <Routes>
          <Route path="/" element={<Planner />} />
          <Route path="/results" element={<Results />} />
          <Route path="/login" element={<Login />} />
          <Route path="/trips" element={<RequireAuth><Trips /></RequireAuth>} />
          <Route path="/trips/:id" element={<RequireAuth><TripDetail /></RequireAuth>} />
          <Route path="/alerts" element={<RequireAuth><Alerts /></RequireAuth>} />
          <Route path="*" element={<div className="page"><h1>Page not found</h1><NavLink to="/">Go to planner</NavLink></div>} />
        </Routes>
      </main>
      <footer className="footer">
        FogGuard prototype · Winter Hacks / AWS Bharat Build 2026 · Map data © OpenStreetMap contributors
      </footer>
    </>
  );
}
