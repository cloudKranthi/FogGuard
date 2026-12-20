import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client.js';
import { Spinner, ErrorBox, Disclaimer } from '../components/ui.jsx';
import { inputISTToIso, isoToInputIST, tomorrowAtIST } from '../lib/time.js';

export default function Planner() {
  const navigate = useNavigate();
  const [locations, setLocations] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [originId, setOriginId] = useState('DEL');
  const [destinationId, setDestinationId] = useState('AGR');
  const [departure, setDeparture] = useState(isoToInputIST(tomorrowAtIST(6)));
  const [formError, setFormError] = useState('');

  const loadLocations = () => {
    setLoadError(null);
    api.locations().then(setLocations).catch(setLoadError);
  };
  useEffect(loadLocations, []);

  const submit = (e) => {
    e.preventDefault();
    if (!originId || !destinationId) return setFormError('Choose both an origin and a destination.');
    if (originId === destinationId) return setFormError('Origin and destination must be different.');
    if (!departure) return setFormError('Choose a departure date and time.');
    const iso = inputISTToIso(departure);
    if (new Date(iso).getTime() < Date.now() - 15 * 60000) return setFormError('Departure time must be in the future.');
    setFormError('');
    navigate(`/results?${new URLSearchParams({ origin: originId, dest: destinationId, dep: iso })}`);
  };

  const demo = () => {
    navigate(`/results?${new URLSearchParams({ origin: 'DEL', dest: 'AGR', dep: tomorrowAtIST(6) })}`);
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
        {!locations && !loadError && <Spinner label="Loading supported locations" />}
        {locations && (
          <>
            <div className="form-row">
              <label>
                <span>From</span>
                <select value={originId} onChange={(e) => setOriginId(e.target.value)}>
                  {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
              </label>
              <button
                type="button"
                className="btn btn-icon swap"
                aria-label="Swap origin and destination"
                onClick={() => { setOriginId(destinationId); setDestinationId(originId); }}
              >
                ⇄
              </button>
              <label>
                <span>To</span>
                <select value={destinationId} onChange={(e) => setDestinationId(e.target.value)}>
                  {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
              </label>
            </div>
            <label>
              <span>Departure (IST)</span>
              <input type="datetime-local" value={departure} onChange={(e) => setDeparture(e.target.value)} required />
            </label>
            <p className="muted small">Supported corridors for the demo: Delhi–Agra and Delhi–Jaipur, either direction.</p>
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
