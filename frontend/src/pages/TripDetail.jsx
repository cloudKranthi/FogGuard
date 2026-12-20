import { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { api, USE_MOCK } from '../api/client.js';
import AssessmentView from '../components/AssessmentView.jsx';
import { Spinner, ErrorBox, Disclaimer } from '../components/ui.jsx';
import { MonitorBadge, shortId } from './Trips.jsx';
import { useAuth } from '../auth.jsx';
import { AlertCard } from './Alerts.jsx';
import { formatIST, formatAge } from '../lib/time.js';

export default function TripDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [params] = useSearchParams();
  const highlight = params.get('segment');
  const [trip, setTrip] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const [alertsFailed, setAlertsFailed] = useState(false);

  const load = useCallback(() => {
    setError(null);
    return Promise.all([
      api.getJourney(id),
      api.journeyAlerts(id).then((al) => ({ ok: true, al }), () => ({ ok: false, al: [] })),
    ])
      .then(([t, { ok, al }]) => {
        setTrip(t);
        setAlertsFailed(!ok);
        setAlerts(al.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)));
      })
      .catch(setError);
  }, [id]);
  useEffect(() => { load(); }, [load]);

  const act = async (fn, okMsg) => {
    setBusy(true);
    setNotice(null);
    try {
      const res = await fn();
      setNotice({ kind: 'ok', text: res?.message || okMsg });
      await load();
      window.dispatchEvent(new Event('fogguard:alerts-changed'));
    } catch (e) {
      setNotice({ kind: 'err', text: e.message });
    } finally {
      setBusy(false);
    }
  };

  if (error) return <div className="page"><ErrorBox error={error} onRetry={load}><Link className="btn btn-secondary" to="/trips">All trips</Link></ErrorBox></div>;
  if (!trip) return <div className="page"><Spinner label="Loading trip" /></div>;

  const active = trip.status === 'PLANNED';
  const a = trip.assessment;

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <Link to="/trips" className="back">← All trips</Link>
          <h1>{trip.originName} → {trip.destinationName}</h1>
          <p className="muted mono small">Trip {shortId(trip.journeyId)}</p>
        </div>
      </div>

      <section className="card status-panel">
        <div className="status-grid">
          <div><span className="stat-label">Status</span><MonitorBadge j={trip} /></div>
          <div><span className="stat-label">Departure</span><span>{formatIST(trip.departureAt)}</span></div>
          <div><span className="stat-label">Last successful check</span><span>{formatIST(trip.lastCheckedAt)} <span className="muted">({formatAge(trip.lastCheckedAt)})</span></span></div>
          <div>
            <span className="stat-label">Email alerts</span>
            <span>{trip.emailAlertsEnabled ? <>On · {user?.email}</> : 'Off'}</span>
          </div>
        </div>
        {notice && <p className={notice.kind === 'ok' ? 'notice-ok' : 'field-error'} role="status">{notice.text}</p>}
        <div className="form-actions">
          {active && trip.monitoringEnabled && (
            <button className="btn btn-secondary" disabled={busy} onClick={() => act(() => api.patchJourney(id, { monitoringEnabled: false }), 'Monitoring paused.')}>
              Pause monitoring
            </button>
          )}
          {active && !trip.monitoringEnabled && (
            <button className="btn btn-secondary" disabled={busy} onClick={() => act(() => api.patchJourney(id, { monitoringEnabled: true }), 'Monitoring resumed.')}>
              Resume monitoring
            </button>
          )}
          {active && (
            <button
              className="btn btn-danger"
              disabled={busy}
              onClick={() => window.confirm('Cancel this trip? Monitoring stops and no more alerts are sent.') && act(() => api.patchJourney(id, { status: 'CANCELLED' }), 'Trip cancelled. Monitoring stopped.')}
            >
              Cancel trip
            </button>
          )}
          {USE_MOCK && api.replayRecheck && active && trip.monitoringEnabled && (
            <button className="btn btn-replay" disabled={busy} onClick={() => act(() => api.replayRecheck(id))}>
              Run recheck (REPLAY: worsening forecast)
            </button>
          )}
        </div>
        {USE_MOCK && active && (
          <p className="muted small">
            REPLAY runs a scripted 30-minute recheck. The first run worsens one segment and records one alert. Running it
            again returns the same forecast, so no duplicate alert is created.
          </p>
        )}
      </section>

      {alertsFailed && <p className="note">Alerts for this trip could not be loaded. <button className="btn btn-link" onClick={load}>Retry</button></p>}
      {alerts.length > 0 && (
        <section className="card">
          <h2>Alerts for this trip</h2>
          <div className="alert-list">
            {alerts.map((al) => (
              <AlertCard key={al.id} alert={al} hideTripLink onAck={() => act(() => api.ackAlert(al.id), 'Alert acknowledged.')} />
            ))}
          </div>
        </section>
      )}

      <h2 className="section-title">Current assessment</h2>
      <AssessmentView a={a} highlightSegmentId={highlight} />
      <p className="muted small">
        To compare a different departure time,{' '}
        <Link to={new Date(a.departureAt).getTime() > Date.now()
          ? `/results?${new URLSearchParams({ origin: trip.originName, dest: trip.destinationName, dep: a.departureAt })}`
          : `/?${new URLSearchParams({ origin: trip.originName, dest: trip.destinationName })}`}
        >reassess this route</Link>.
      </p>
      <Disclaimer />
    </div>
  );
}
