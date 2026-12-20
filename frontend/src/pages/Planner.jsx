import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api, USE_MOCK } from '../api/client.js';
import { Disclaimer, Legend } from '../components/ui.jsx';
import { formatIST, inputISTToIso, isoToInputIST, tomorrowAtIST } from '../lib/time.js';

const LAST_ROUTE_KEY = 'fogguard.lastRoute';
const PRESET_HOURS = [4, 5, 6, 7];

function readLastRoute() {
  try {
    return JSON.parse(localStorage.getItem(LAST_ROUTE_KEY)) || {};
  } catch {
    return {};
  }
}

// Illustration: the same road at two departure times. Not data; captioned as such.
function Road({ y, label, segments }) {
  return (
    <g>
      <text x="0" y={y - 14} className="hc-label">{label}</text>
      <rect x="0" y={y - 6} width="560" height="12" rx="6" fill="#08111E" />
      {segments.map((s) => (
        <g key={s.x}>
          <rect
            x={s.x + 2} y={y - 3} width={s.w - 4} height="6" rx="3"
            fill={s.c} strokeDasharray={s.dash ? '5 5' : undefined}
            opacity={s.dash ? 0.9 : 1}
          />
          <text x={s.x + s.w / 2} y={y + 22} textAnchor="middle" className="hc-band">{s.t}</text>
        </g>
      ))}
    </g>
  );
}

function HeroCompare() {
  const H = '#FF8585', M = '#FFC15C', L = '#66DB9B';
  return (
    <figure className="hero-compare">
      <svg viewBox="0 -4 560 156" role="img" aria-labelledby="hc-title">
        <title id="hc-title">Illustration: leaving at 06:00 crosses two High stretches; leaving at 07:00 crosses one Moderate stretch.</title>
        <Road y={30} label="Leave 06:00" segments={[
          { x: 0, w: 120, c: L, t: 'Lower' },
          { x: 120, w: 150, c: H, t: 'High' },
          { x: 270, w: 110, c: M, t: 'Moderate' },
          { x: 380, w: 110, c: H, t: 'High' },
          { x: 490, w: 70, c: L, t: 'Lower' },
        ]} />
        <Road y={110} label="Leave 07:00" segments={[
          { x: 0, w: 270, c: L, t: 'Lower' },
          { x: 270, w: 110, c: M, t: 'Moderate' },
          { x: 380, w: 180, c: L, t: 'Lower' },
        ]} />
      </svg>
      <figcaption>Illustration, not a forecast. Same road, two departure times.</figcaption>
    </figure>
  );
}

function IconSwap() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7" />
    </svg>
  );
}

function IconClear() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}

function PlaceInput({ id, label, value, onChange, error, inputRef }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="input-wrap">
        <input
          id={id} ref={inputRef} list="place-suggestions" value={value}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={error ? `${id}-err` : undefined}
          onChange={(e) => onChange(e.target.value)}
          maxLength={150} placeholder="Town or city" autoComplete="off"
        />
        {value && (
          <button type="button" className="input-clear" aria-label={`Clear ${label}`} onClick={() => { onChange(''); inputRef.current?.focus(); }}>
            <IconClear />
          </button>
        )}
      </div>
      {error && <p id={`${id}-err`} className="field-error">{error}</p>}
    </div>
  );
}

export default function Planner() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const last = readLastRoute();
  const [locations, setLocations] = useState(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [origin, setOrigin] = useState(params.get('origin') || last.origin || 'New Delhi');
  const [destination, setDestination] = useState(params.get('dest') || last.dest || 'Agra');
  const [departure, setDeparture] = useState(isoToInputIST(tomorrowAtIST(6)));
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const refs = { origin: useRef(null), dest: useRef(null), dep: useRef(null) };

  useEffect(() => {
    api.locations().then(setLocations).catch(() => setLoadFailed(true));
  }, []);

  const depIso = departure ? inputISTToIso(departure) : null;
  const depValid = depIso && !Number.isNaN(new Date(depIso).getTime());
  const minInput = isoToInputIST(new Date().toISOString());
  const names = locations?.map((l) => l.name) ?? [];
  const known = (v) => names.some((n) => n.toLowerCase() === v.toLowerCase());

  const submit = (e) => {
    e.preventDefault();
    const o = origin.trim();
    const d = destination.trim();
    const next = {};
    if (!o) next.origin = 'Enter where you start.';
    if (!d) next.dest = 'Enter where you are going.';
    if (o && d && o.toLowerCase() === d.toLowerCase()) next.dest = 'Destination must be different from the start.';
    if (USE_MOCK && locations) {
      const list = names.join(', ');
      if (o && !known(o)) next.origin = `Demo data has no "${o}". Try one of: ${list}.`;
      if (d && !known(d) && !next.dest) next.dest = `Demo data has no "${d}". Try one of: ${list}.`;
    }
    if (!departure) next.dep = 'Choose a departure date and time.';
    else if (!depValid) next.dep = 'Choose a valid departure date and time.';
    else if (new Date(depIso).getTime() <= Date.now()) next.dep = 'Departure time must be in the future.';
    setErrors(next);
    const first = ['origin', 'dest', 'dep'].find((k) => next[k]);
    if (first) { refs[first].current?.focus(); return; }
    try { localStorage.setItem(LAST_ROUTE_KEY, JSON.stringify({ origin: o, dest: d })); } catch { /* storage off */ }
    setBusy(true);
    navigate(`/results?${new URLSearchParams({ origin: o, dest: d, dep: depIso })}`);
  };

  const demo = () => {
    navigate(`/results?${new URLSearchParams({ origin: 'New Delhi', dest: 'Agra', dep: tomorrowAtIST(6) })}`);
  };

  const presetValue = (h) => isoToInputIST(tomorrowAtIST(h));

  return (
    <div className="page planner">
      <div className="planner-top">
        <section className="hero">
          <h1>See the fog before you reach it.</h1>
          <p>Check forecast visibility along your route and compare departure times before you leave.</p>
          <HeroCompare />
          <Legend />
        </section>

        <form className="card form planner-card" onSubmit={submit} noValidate>
          <h2>Plan a journey</h2>
          {locations && (
            <datalist id="place-suggestions">
              {locations.map((l) => <option key={l.name} value={l.name} />)}
            </datalist>
          )}
          <div className="form-row">
            <PlaceInput id="origin" label="From" value={origin} onChange={setOrigin} error={errors.origin} inputRef={refs.origin} />
            <button
              type="button" className="btn btn-icon swap" aria-label="Swap origin and destination"
              onClick={() => { setOrigin(destination); setDestination(origin); }}
            >
              <IconSwap />
            </button>
            <PlaceInput id="dest" label="To" value={destination} onChange={setDestination} error={errors.dest} inputRef={refs.dest} />
          </div>

          <div className="field">
            <label htmlFor="dep">Departure (IST)</label>
            <input
              id="dep" ref={refs.dep} type="datetime-local" value={departure} min={minInput}
              aria-invalid={errors.dep ? 'true' : undefined}
              aria-describedby={errors.dep ? 'dep-err dep-readout' : 'dep-readout'}
              onChange={(e) => setDeparture(e.target.value)} required
            />
            <p id="dep-readout" className="dep-readout">{depValid ? formatIST(depIso) : 'No time chosen'}</p>
            <div className="chips" role="group" aria-label="Tomorrow, pre-dawn">
              <span className="chips-label">Tomorrow</span>
              {PRESET_HOURS.map((h) => {
                const v = presetValue(h);
                return (
                  <button key={h} type="button" className="time-chip" aria-pressed={departure === v} onClick={() => setDeparture(v)}>
                    {String(h).padStart(2, '0')}:00
                  </button>
                );
              })}
            </div>
            {errors.dep && <p id="dep-err" className="field-error">{errors.dep}</p>}
          </div>

          <p className="muted small">
            {USE_MOCK
              ? 'Demo data covers Delhi–Agra and Delhi–Jaipur, either direction.'
              : 'Type any town or city in India. FogGuard looks it up and plans the road route.'}
            {loadFailed && ' Place suggestions did not load; typing still works.'}
          </p>
          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={busy} aria-busy={busy}>
              {busy ? 'Assessing…' : 'Assess route'}
            </button>
            <button type="button" className="btn-link" onClick={demo}>
              Or run the demo: Delhi → Agra, tomorrow 06:00
            </button>
          </div>
        </form>
      </div>

      <section className="how" aria-label="How it works">
        <div><span className="how-num">1</span><p><strong>Plan.</strong> Pick a route and departure time.</p></div>
        <div><span className="how-num">2</span><p><strong>Assess.</strong> See each ~10 km segment coloured by forecast visibility at your ETA.</p></div>
        <div><span className="how-num">3</span><p><strong>Compare.</strong> Check whether leaving 1 or 2 hours later lowers exposure.</p></div>
        <div><span className="how-num">4</span><p><strong>Monitor.</strong> Sign in, save the trip, and get an email alert if the forecast worsens.</p></div>
      </section>

      <Disclaimer />
    </div>
  );
}
