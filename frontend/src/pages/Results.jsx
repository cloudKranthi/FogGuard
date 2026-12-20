import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api/client.js';
import AssessmentView from '../components/AssessmentView.jsx';
import { Spinner, ErrorBox, Disclaimer } from '../components/ui.jsx';

export default function Results() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const originId = params.get('origin');
  const destinationId = params.get('dest');
  const departureAt = params.get('dep');

  const [state, setState] = useState({ loading: true, error: null, data: null });

  const run = useCallback(() => {
    setState({ loading: true, error: null, data: null });
    api
      .assess({ originId, destinationId, departureAt })
      .then((data) => setState({ loading: false, error: null, data }))
      .catch((error) => setState({ loading: false, error, data: null }));
  }, [originId, destinationId, departureAt]);

  useEffect(run, [run]);

  const pickWindow = (dep) => {
    setParams({ origin: originId, dest: destinationId, dep });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!originId || !destinationId || !departureAt) {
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
          <h1>{a ? `${a.originName} → ${a.destinationName}` : 'Assessing route'}</h1>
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
          <SavePanel input={{ originId, destinationId, departureAt: a.departureAt }} onSaved={(id) => navigate(`/trips/${id}`)} />
          <Disclaimer />
        </>
      )}
    </div>
  );
}

function SavePanel({ input, onSaved }) {
  const [monitor, setMonitor] = useState(true);
  const [wantEmail, setWantEmail] = useState(false);
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  const canSave = !saving && (!wantEmail || (emailValid && consent));

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await api.saveJourney({
        ...input,
        monitoringEnabled: monitor,
        alertEmail: monitor && wantEmail ? email : undefined,
      });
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
        While monitoring is on, FogGuard rechecks the forecast every 30 minutes until the estimated arrival and records
        an alert if any segment gets worse.
      </p>
      <label className="check">
        <input type="checkbox" checked={monitor} onChange={(e) => setMonitor(e.target.checked)} />
        <span>Monitor forecast changes (in-app alerts)</span>
      </label>
      {monitor && (
        <label className="check">
          <input type="checkbox" checked={wantEmail} onChange={(e) => setWantEmail(e.target.checked)} />
          <span>Also email me when the forecast worsens</span>
        </label>
      )}
      {monitor && wantEmail && (
        <div className="email-box">
          <label>
            <span>Email address</span>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
          </label>
          {email && !emailValid && <p className="field-error">Enter a valid email address.</p>}
          <label className="check">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            <span>
              I agree to receive FogGuard alert emails for this trip. AWS will send a confirmation email first; alerts
              only start after I confirm.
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
