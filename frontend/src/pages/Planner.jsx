import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api, USE_MOCK } from '../api/client.js';
import { Spinner, ErrorBox, Disclaimer } from '../components/ui.jsx';
import { inputISTToIso, isoToInputIST, tomorrowAtIST } from '../lib/time.js';

export default function Planner() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [locations, setLocations] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [origin, setOrigin] = useState(params.get('origin') || 'New Delhi');
  const [destination, setDestination] = useState(params.get('dest') || 'Agra');
  const [departure, setDeparture] = useState(isoToInputIST(tomorrowAtIST(6)));
  const [formError, setFormError] = useState('');
  const [badFields, setBadFields] = useState([]);
  const fail = (msg, fields) => { setFormError(msg); setBadFields(fields); };
  const bad = (f) => (badFields.includes(f) ? 'true' : undefined);

  const loadLocations = () => {
    setLoadError(null);
    api.locations().then(setLocations).catch(setLoadError);
  };
  useEffect(loadLocations, []);

  const submit = (e) => {
    e.preventDefault();
    const o = origin.trim();
    const d = destination.trim();
    if (!o || !d) return fail('Enter both where you start and where you are going.', [!o && 'origin', !d && 'dest'].filter(Boolean));
    if (o.toLowerCase() === d.toLowerCase()) return fail('Start and destination must be different.', ['origin', 'dest']);
    if (!departure) return fail('Choose a departure date and time.', ['dep']);
    const iso = inputISTToIso(departure);
    const t = new Date(iso).getTime();
    if (Number.isNaN(t)) return fail('Choose a valid departure date and time.', ['dep']);
    if (t <= Date.now()) return fail('Departure time must be in the future.', ['dep']);
    fail('', []);
    navigate(`/results?${new URLSearchParams({ origin: o, dest: d, dep: iso })}`);
  };

  const demo = () => {
    navigate(`/results?${new URLSearchParams({ origin: 'New Delhi', dest: 'Agra', dep: tomorrowAtIST(6) })}`);
  };

  return (
    <div className="page planner">
      <section className="hero">
        <h1>See where fog could meet your journey</h1>
        <p>
          FogGuard checks the forecast visibility for each part of your route at the time you are expected to reach
          it, then compares later departure windows.
        </p>
      </section>

      <form className="card form" onSubmit={submit} noValidate>
        <h2>Plan a journey</h2>
        {loadError && <ErrorBox error={loadError} onRetry={loadLocations} />}
        {!locations && !loadError && <Spinner label="Loading place suggestions" />}
        {locations && (
          <>
            <datalist id="place-suggestions">
              {locations.map((l) => <option key={l.name} value={l.name} />)}
            </datalist>
            <div className="form-row">
              <label>
                <span>From</span>
                <input list="place-suggestions" value={origin} aria-invalid={bad('origin')} onChange={(e) => setOrigin(e.target.value)} maxLength={150} placeholder="Town or city" autoComplete="off" />
              </label>
              <button
                type="button"
                className="btn btn-icon swap"
                aria-label="Swap origin and destination"
                onClick={() => { setOrigin(destination); setDestination(origin); }}
              >
                ⇄
              </button>
              <label>
                <span>To</span>
                <input list="place-suggestions" value={destination} aria-invalid={bad('dest')} onChange={(e) => setDestination(e.target.value)} maxLength={150} placeholder="Town or city" autoComplete="off" />
              </label>
            </div>
            <label>
              <span>Departure (IST)</span>
              <input type="datetime-local" value={departure} aria-invalid={bad('dep')} onChange={(e) => setDeparture(e.target.value)} required />
            </label>
            <p className="muted small">
              {USE_MOCK
                ? 'Demo data covers Delhi–Agra and Delhi–Jaipur, either direction.'
                : 'Type any town or city in India. FogGuard looks it up and plans the road route.'}
            </p>
            {formError && <p className="field-error" role="alert">{formError}</p>}
            <div className="form-actions">
              <button type="submit" className="btn btn-primary">Assess route</button>
              <button type="button" className="btn btn-secondary" onClick={demo}>
                Demo: Delhi → Agra, tomorrow 06:00
              </button>
            </div>
          </>
        )}
      </form>

      <section className="how">
        <div><span className="how-num">1</span><p><strong>Plan.</strong> Pick a route and departure time.</p></div>
        <div><span className="how-num">2</span><p><strong>Assess.</strong> See each ~10 km segment coloured by forecast visibility at your ETA.</p></div>
        <div><span className="how-num">3</span><p><strong>Compare.</strong> Check whether leaving 1 or 2 hours later lowers exposure.</p></div>
        <div><span className="how-num">4</span><p><strong>Monitor.</strong> Save the trip and get an alert if the forecast worsens.</p></div>
      </section>

      <Disclaimer />
    </div>
  );
}
