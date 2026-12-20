import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { BandChip, Spinner, ErrorBox } from '../components/ui.jsx';
import { formatIST, formatAge } from '../lib/time.js';

export function AlertCard({ alert, onAck, hideTripLink }) {
  const isNew = alert.isNew;
  return (
    <article className={`alert-card ${isNew ? 'alert-new' : ''}`}>
      <header>
        <span className={`badge ${isNew ? 'badge-alert' : 'badge-off'}`}>{isNew ? 'New' : 'Acknowledged'}</span>
        {alert.replay && <span className="badge badge-replay">REPLAY · simulated update</span>}
        {alert.simulated && !alert.replay && <span className="badge badge-replay">SIMULATED</span>}
        <span className="muted small">{formatIST(alert.createdAt)} · {formatAge(alert.createdAt)}</span>
      </header>
      {!hideTripLink && (
        <h3>
          <Link to={`/trips/${alert.journeyId}`}>{alert.originName ? `${alert.originName} → ${alert.destinationName}` : alert.journeyId}</Link>
        </h3>
      )}
      <div className="transition">
        <span>Segment <strong className="mono">{alert.segmentId}</strong></span>
        <BandChip value={alert.previousBand} />
        <span aria-label="changed to">→</span>
        <BandChip value={alert.newBand} />
      </div>
      <p>{alert.reason}</p>
      {alert.source && <p className="source">Source: {alert.source}</p>}
      <div className="form-actions">
        <Link className="btn btn-secondary" to={`/trips/${alert.journeyId}?segment=${encodeURIComponent(alert.segmentId)}`}>Inspect section</Link>
        {isNew && <button className="btn btn-primary" onClick={onAck}>Acknowledge</button>}
      </div>
    </article>
  );
}

export default function Alerts() {
  const [alerts, setAlerts] = useState(null);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('UNREAD');
  const [partial, setPartial] = useState(false);
  const seq = useRef(0);

  const load = useCallback(() => {
    setError(null);
    const mine = ++seq.current; // only the newest request may update the list
    api.allAlerts()
      .then((a) => {
        if (mine !== seq.current) return;
        setPartial(!!a.partial);
        setAlerts([...a].sort((x, y) => new Date(y.createdAt) - new Date(x.createdAt)));
      })
      .catch((e) => { if (mine === seq.current) setError(e); });
  }, []);
  useEffect(() => { load(); }, [load]);

  const ack = async (id) => {
    try {
      await api.ackAlert(id);
      load();
      window.dispatchEvent(new Event('fogguard:alerts-changed'));
    } catch (e) {
      setError(e);
    }
  };

  const shown = alerts?.filter((a) => filter === 'ALL' || a.isNew) ?? [];

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Alert history</h1>
          <p className="muted">Alerts appear when a recheck finds a segment has moved to a worse band. You make the travel decision.</p>
        </div>
        <div className="seg-toggle" role="group" aria-label="Filter alerts">
          <button className={filter === 'UNREAD' ? 'on' : ''} onClick={() => setFilter('UNREAD')}>New</button>
          <button className={filter === 'ALL' ? 'on' : ''} onClick={() => setFilter('ALL')}>All</button>
        </div>
      </div>

      {error && <ErrorBox error={error} onRetry={load} />}
      {partial && <p className="note">Some trips' alerts could not be loaded. <button className="btn btn-link" onClick={load}>Retry</button></p>}
      {!alerts && !error && <Spinner label="Loading alerts" />}
      {alerts && shown.length === 0 && (
        <div className="card empty">
          <p>{filter === 'UNREAD' ? 'No new alerts.' : 'No alerts yet.'}</p>
          <p className="muted small">Save a trip with monitoring on. Alerts show here when its forecast worsens.</p>
        </div>
      )}
      <div className="alert-list">
        {shown.map((a) => <AlertCard key={a.id} alert={a} onAck={() => ack(a.id)} />)}
      </div>
    </div>
  );
}
