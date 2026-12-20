import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, USE_MOCK } from '../api/client.js';
import { resetMockData } from '../api/mock.js';
import { BandChip, Spinner, ErrorBox } from '../components/ui.jsx';
import { formatIST, formatAge } from '../lib/time.js';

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
  const [trips, setTrips] = useState(null);
  const [error, setError] = useState(null);

  const load = () => {
    setError(null);
    api.listJourneys().then((t) => setTrips([...t].sort((a, b) => new Date(a.departureAt) - new Date(b.departureAt)))).catch(setError);
  };
  useEffect(load, []);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Saved trips</h1>
          <p className="muted">Demo operator: <strong>FogGuard Demo Fleet</strong> (single shared session)</p>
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
                    <span className="mono muted small block">{j.journeyId}</span>
                  </td>
                  <td data-label="Departure" className="nowrap">{formatIST(j.departureAt)}</td>
                  <td data-label="Exposure"><BandChip value={j.summary?.worstBand} /></td>
                  <td data-label="Monitoring"><MonitorBadge j={j} /></td>
                  <td data-label="Last check" className="nowrap">{formatAge(j.lastCheckedAt)}</td>
                  <td data-label="Alerts">
                    {j.openAlerts > 0
                      ? <Link to="/alerts" className="badge badge-alert">{j.openAlerts} new</Link>
                      : <span className="muted">None</span>}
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
            if (window.confirm('Delete all mock trips and alerts stored in this browser?')) {
              resetMockData();
              load();
              window.dispatchEvent(new Event('fogguard:alerts-changed'));
            }
          }}
        >
          Reset demo data
        </button>
      )}
    </div>
  );
}
