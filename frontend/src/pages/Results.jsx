import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { api, USE_MOCK } from '../api/client.js';
import { useAuth } from '../auth.jsx';
import AssessmentView from '../components/AssessmentView.jsx';
import { Spinner, ErrorBox, Disclaimer } from '../components/ui.jsx';

// True when the place the geocoder picked does not contain what the user typed
// ("New Delhi" came back as "Delhi, India").
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const renamed = (typed, matched) => !!typed && !norm(matched).includes(norm(typed));

export default function Results() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const source = params.get('origin');
  const destination = params.get('dest');
  const departureAt = params.get('dep');

  const [state, setState] = useState({ loading: true, error: null, data: null });

  const run = useCallback(() => {
    setState({ loading: true, error: null, data: null });
    api
      .assess({ source, destination, departureAt })
      .then((data) => setState({ loading: false, error: null, data }))
      .catch((error) => setState({ loading: false, error, data: null }));
  }, [source, destination, departureAt]);

  useEffect(run, [run]);

  const pickWindow = (dep) => {
    setParams({ origin: source, dest: destination, dep });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!source || !destination || !departureAt || Number.isNaN(new Date(departureAt).getTime())) {
    return (
      <div className="page">
        <ErrorBox error={{ message: 'No journey selected.' }}>
          <Link className="btn btn-primary" to="/">Plan a journey</Link>
        </ErrorBox>
      </div>
    );
  }

  const a = state.data;
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <Link to="/" className="back">← Change journey</Link>
          <h1>{a ? `${a.originName} → ${a.destinationName}` : state.error ? 'Could not assess route' : 'Assessing route'}</h1>
          {a && (renamed(source, a.originName) || renamed(destination, a.destinationName)) && (
            <p className="muted small matched-note">
              You entered “{source}” → “{destination}”. Check these are the places you meant.
            </p>
          )}
        </div>
      </div>

      {state.loading && (
        <div className="card"><Spinner label="Fetching route and forecasts for each segment" /></div>
      )}
      {state.error && (
        <ErrorBox error={state.error} onRetry={run}>
          <Link className="btn btn-secondary" to="/">Back to planner</Link>
        </ErrorBox>
      )}

      {a && (
        <>
          <AssessmentView a={a} onPickWindow={pickWindow} />
          <SavePanel input={{ source, destination, departureAt: a.departureAt }} onSaved={(id) => navigate(`/trips/${id}`)} />
          <Disclaimer />
        </>
      )}
    </div>
  );
}

function SavePanel({ input, onSaved }) {
  const { status, user } = useAuth();
  const location = useLocation();
  const [monitor, setMonitor] = useState(true);
  const [wantEmail, setWantEmail] = useState(false);
  const [consent, setConsent] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  if (status !== 'in') {
    const next = location.pathname + location.search;
    return (
      <section className="card save-panel">
        <h2>Save and monitor this journey</h2>
        <p className="muted small">
          Sign in to save this trip. FogGuard then rechecks the forecast until the estimated arrival and records an alert
          if any segment gets worse.
        </p>
        <div className="form-actions">
          <Link className="btn btn-primary" to={`/login?${new URLSearchParams({ next })}`}>Sign in to save</Link>
          <Link className="btn btn-secondary" to={`/login?${new URLSearchParams({ next, mode: 'register' })}`}>Create account</Link>
        </div>
      </section>
    );
  }

  const email = monitor && wantEmail;
  const canSave = !saving && (!email || consent);

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await api.saveJourney({ ...input, monitoringEnabled: monitor, emailAlertsEnabled: email });
      onSaved(res.journeyId);
    } catch (e) {
      setError(e);
      setSaving(false);
    }
  };

  return (
    <section className="card save-panel">
      <h2>Save and monitor this journey</h2>
      <p className="muted small">
        While monitoring is on, FogGuard rechecks the forecast until the estimated arrival and records an alert if any
        segment gets worse.
      </p>
      <label className="check">
        <input type="checkbox" checked={monitor} onChange={(e) => setMonitor(e.target.checked)} />
        <span>Monitor forecast changes (in-app alerts)</span>
      </label>
      {monitor && (
        <label className="check">
          <input type="checkbox" checked={wantEmail} onChange={(e) => setWantEmail(e.target.checked)} />
          <span>Also email me at <strong>{user?.email}</strong> when the forecast worsens</span>
        </label>
      )}
      {monitor && !USE_MOCK && (
        <p className="muted small">
          Prototype limit: email alerts only work for the address the FogGuard team set up for the demo. Other accounts
          get in-app alerts only.
        </p>
      )}
      {email && (
        <div className="email-box">
          <label className="check">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            <span>
              I agree to receive FogGuard alert emails for this trip. AWS may send a confirmation email first; alerts
              only start after I confirm it.
            </span>
          </label>
        </div>
      )}
      {error && <ErrorBox error={error} />}
      <button className="btn btn-primary" onClick={save} disabled={!canSave}>
        {saving ? 'Saving…' : monitor ? 'Save and monitor' : 'Save trip'}
      </button>
    </section>
  );
}
