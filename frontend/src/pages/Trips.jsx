import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, USE_MOCK } from '../api/client.js';
import { resetMockData } from '../api/mock.js';
import { BandChip, Spinner, ErrorBox } from '../components/ui.jsx';
import { formatIST, formatAge } from '../lib/time.js';
import { useAuth } from '../auth.jsx';

export const shortId = (id) => String(id).slice(0, 8).toUpperCase();

export const STATUS_LABEL = {
  PLANNED: 'Planned',
  CANCELLED: 'Cancelled',
  COMPLETED: 'Completed',
};

export function MonitorBadge({ j }) {
  if (j.status === 'CANCELLED') return <span className="badge badge-off">Cancelled</span>;
  if (j.status === 'COMPLETED') return <span className="badge badge-off">Ended (trip completed)</span>;
  return j.monitoringEnabled
    ? <span className="badge badge-on"><span className="pulse" aria-hidden="true" />Monitoring</span>
    : <span className="badge badge-off">Not monitored</span>;
}

export default function Trips() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [trips, setTrips] = useState(null);
  const [error, setError] = useState(null);

  const load = () => {
    setError(null);
    Promise.all([api.listJourneys(), api.allAlerts().catch(() => null)])
      .then(([t, alerts]) => {
        const unread = {};
        (alerts || []).filter((a) => a.isNew).forEach((a) => { unread[a.journeyId] = (unread[a.journeyId] || 0) + 1; });
        const alertsKnown = alerts != null && !alerts.partial;
        setTrips(t.map((j) => ({ ...j, openAlerts: unread[j.journeyId] || 0, alertsKnown: alertsKnown || unread[j.journeyId] > 0 }))
          .sort((a, b) => new Date(a.departureAt) - new Date(b.departureAt)));
      })
      .catch(setError);
  };
  useEffect(load, []);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Saved trips</h1>
          <p className="muted">Trips saved to {user?.name ? <strong>{user.name}</strong> : 'your account'}.</p>
        </div>
        <Link to="/" className="btn btn-primary">Plan a trip</Link>
      </div>

      {error && <ErrorBox error={error} onRetry={load} />}
      {!trips && !error && <Spinner label="Loading trips" />}
      {trips && trips.length === 0 && (
        <div className="card empty">
          <p>No saved trips yet.</p>
          <Link to="/" className="btn btn-primary">Plan your first trip</Link>
        </div>
      )}
      {trips && trips.length > 0 && (
        <div className="table-wrap card">
          <table className="trips-table">
            <thead>
              <tr>
                <th>Route</th>
                <th>Departure</th>
                <th>Exposure</th>
                <th>Monitoring</th>
                <th>Last check</th>
                <th>Alerts</th>
              </tr>
            </thead>
            <tbody>
              {trips.map((j) => (
                <tr key={j.journeyId}>
                  <td data-label="Route">
                    <Link to={`/trips/${j.journeyId}`} className="trip-link">
                      {j.originName} → {j.destinationName}
                    </Link>
                    <span className="mono muted small block">
                      Trip {shortId(j.journeyId)}
                      {j.simulated && <> <span className="badge badge-replay">SIMULATED</span></>}
                    </span>
                  </td>
                  <td data-label="Departure" className="nowrap">{formatIST(j.departureAt)}</td>
                  <td data-label="Exposure"><BandChip value={j.summary?.worstBand} /></td>
                  <td data-label="Monitoring"><MonitorBadge j={j} /></td>
                  <td data-label="Last check" className="nowrap">{formatAge(j.lastCheckedAt)}</td>
                  <td data-label="Alerts">
                    {j.openAlerts > 0
                      ? <Link to="/alerts" className="badge badge-alert">{j.openAlerts} new</Link>
                      : j.alertsKnown ? <span className="muted">None</span> : <span className="muted">Unknown</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {USE_MOCK && trips?.length > 0 && (
        <button
          className="btn btn-link"
          onClick={() => {
            if (window.confirm('Delete all mock accounts, trips and alerts stored in this browser? You will be signed out.')) {
              resetMockData();
              logout();
              navigate('/');
            }
          }}
        >
          Reset demo data
        </button>
      )}
    </div>
  );
}
