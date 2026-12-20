import { useEffect, useState } from 'react';
import { NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { api, USE_MOCK } from './api/client.js';
import Planner from './pages/Planner.jsx';
import Results from './pages/Results.jsx';
import Trips from './pages/Trips.jsx';
import TripDetail from './pages/TripDetail.jsx';
import Alerts from './pages/Alerts.jsx';

function useHealth() {
  const [health, setHealth] = useState(null);
  useEffect(() => {
    api.health().then(setHealth).catch(() => setHealth({ status: 'DOWN' }));
  }, []);
  return health;
}

function useNewAlertCount() {
  const [count, setCount] = useState(0);
  const location = useLocation();
  useEffect(() => {
    const refresh = () => api.allAlerts().then((a) => setCount(a.filter((x) => x.status === 'NEW').length)).catch(() => {});
    refresh();
    window.addEventListener('fogguard:alerts-changed', refresh);
    return () => window.removeEventListener('fogguard:alerts-changed', refresh);
  }, [location.pathname]);
  return count;
}

function StatusBanners({ health }) {
  const inferenceDown = health && health.inference && health.inference !== 'UP';
  return (
    <div className="banners">
      {USE_MOCK && (
        <div className="banner banner-mock">
          <strong>Demo data.</strong> Routes, forecasts and alerts are simulated in your browser. No real weather is shown.
        </div>
      )}
      {health?.status === 'DOWN' && (
        <div className="banner banner-error">
          <strong>Server unreachable.</strong> Assessments and saved trips may not load.
        </div>
      )}
      {inferenceDown && (
        <div className="banner banner-info">
          <strong>Provider-only mode.</strong> The ML visibility model is not in use; bands come from forecast visibility rules.
        </div>
      )}
    </div>
  );
}

export default function App() {
  const health = useHealth();
  const newAlerts = useNewAlertCount();

  return (
    <>
      <header className="topbar">
        <NavLink to="/" className="brand" aria-label="FogGuard home">
          <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true">
            <path d="M16 2 4 7v8c0 7.5 5.1 13.4 12 15 6.9-1.6 12-7.5 12-15V7L16 2Z" fill="#0f766e" />
            <path d="M9 13h14M8 17h16M10 21h12" stroke="#e6fffb" strokeWidth="2" strokeLinecap="round" />
          </svg>
          FogGuard
        </NavLink>
        <nav>
          <NavLink to="/" end>Plan</NavLink>
          <NavLink to="/trips">Saved trips</NavLink>
          <NavLink to="/alerts">
            Alerts {newAlerts > 0 && <span className="nav-count" aria-label={`${newAlerts} new`}>{newAlerts}</span>}
          </NavLink>
        </nav>
      </header>
      <StatusBanners health={health} />
      <main>
        <Routes>
          <Route path="/" element={<Planner />} />
          <Route path="/results" element={<Results />} />
          <Route path="/trips" element={<Trips />} />
          <Route path="/trips/:id" element={<TripDetail />} />
          <Route path="/alerts" element={<Alerts />} />
          <Route path="*" element={<div className="page"><h1>Page not found</h1><NavLink to="/">Go to planner</NavLink></div>} />
        </Routes>
      </main>
      <footer className="footer">
        FogGuard prototype · Winter Hacks / AWS Bharat Build 2026 · Map data © OpenStreetMap contributors
      </footer>
    </>
  );
}
