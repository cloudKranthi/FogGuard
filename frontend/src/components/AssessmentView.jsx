import { useEffect, useRef, useState } from 'react';
import RouteMap from './RouteMap.jsx';
import { BandChip, Legend, ForecastAge } from './ui.jsx';
import { formatKm, formatVisibility, formatDuration } from '../lib/risk.js';
import { formatIST, formatTimeIST } from '../lib/time.js';

export function SummaryStrip({ a }) {
  const s = a.summary;
  const lowerKm = Math.max(0, a.distanceKm - s.estimatedHighExposureKm - s.moderateExposureKm - s.unknownKm);
  return (
    <div className="summary">
      <div className="summary-main">
        <span className="summary-label">Worst band on route</span>
        <BandChip value={s.worstBand} size="lg" />
      </div>
      <Stat label="High exposure" value={formatKm(s.estimatedHighExposureKm)} tone="high" />
      <Stat label="Moderate exposure" value={formatKm(s.moderateExposureKm)} tone="moderate" />
      <Stat label="Lower exposure" value={formatKm(lowerKm)} tone="lower" />
      <Stat label="Unknown" value={formatKm(s.unknownKm)} tone="unknown" />
      <Stat label="Forecast coverage" value={`${s.coveragePct}%`} />
    </div>
  );
}

function Stat({ label, value, tone }) {
  return (
    <div className={`stat ${tone ? `stat-${tone}` : ''}`}>
      <span className="stat-value">{value}</span>
      <span className="stat-label">{label}</span>
    </div>
  );
}

// The backend sets the band. When it says Lower but the ML model is this sure of low
// visibility, the row says so instead of looking fully clear.
const ML_WATCH_P = 0.4;

export function SegmentList({ segments, selectedId, onSelect }) {
  const rowRefs = useRef({});
  useEffect(() => {
    if (selectedId) rowRefs.current[selectedId]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [selectedId]);

  return (
    <div className="table-wrap segment-table" role="region" aria-label="Route segments" tabIndex={0}>
      <table>
        <thead>
          <tr>
            <th>Segment</th>
            <th>Km</th>
            <th>ETA (IST)</th>
            <th>Visibility</th>
            <th>Band</th>
            <th>Why</th>
          </tr>
        </thead>
        <tbody>
          {segments.map((s) => (
            <tr
              key={s.id}
              ref={(el) => { rowRefs.current[s.id] = el; }}
              className={s.id === selectedId ? 'row-selected' : ''}
              onClick={() => onSelect(s.id)}
              tabIndex={0}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(s.id); } }}
            >
              <td className="mono">{s.id}</td>
              <td className="mono nowrap">{Math.round(s.startKm ?? 0)}–{Math.round((s.startKm ?? 0) + s.lengthKm)}</td>
              <td className="mono">{formatTimeIST(s.eta)}</td>
              <td className={`mono nowrap ${s.visibilityM == null ? 'muted' : ''}`}>{formatVisibility(s.visibilityM)}</td>
              <td><BandChip value={s.riskBand} /></td>
              <td className="reason">
                {s.reason}
                {s.riskBand === 'LOWER' && s.modelProbability >= ML_WATCH_P && (
                  <span className="ml-watch">
                    Model sees a {(s.modelProbability * 100).toFixed(0)}% chance of low visibility here. Watch this section.
                  </span>
                )}
                <span className="source">
                  Source: {s.source}
                  {s.modelProbability != null && ` · Model p(low vis) ${(s.modelProbability * 100).toFixed(0)}% (${s.modelVersion})`}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const exposureKey = (c) => [c.worstBand, c.estimatedHighExposureKm, c.moderateExposureKm, c.unknownKm].join('|');

export function ComparisonCards({ options, ranked, currentDepartureAt, onPick }) {
  // Every window the same: no window is "lowest", so say so instead of badging one.
  const allSame = options.length > 1 && options.every((c) => exposureKey(c) === exposureKey(options[0]));
  return (
    <div>
      {!ranked && (
        <p className="note">
          <strong>Not ranked:</strong> forecast coverage is incomplete for at least one window, so FogGuard does not
          recommend one. Unknown sections are never treated as low exposure.
        </p>
      )}
      {ranked && allSame && (
        <p className="note">All {options.length} windows have the same forecast exposure. Leaving later does not lower it.</p>
      )}
      <div className="compare-grid">
        {options.map((c) => {
          const current = new Date(c.departureAt).getTime() === new Date(currentDepartureAt).getTime();
          const best = ranked && !allSame && c.recommended;
          return (
            <article key={c.departureAt} className={`compare-card ${best ? 'compare-best' : ''} ${current ? 'compare-current' : ''}`}>
              <header>
                <span className="compare-offset">{c.offsetMin ? `+${Math.round(c.offsetMin / 6) / 10} h` : 'Selected time'}</span>
                {best && <span className="rank rank-best">Lowest exposure</span>}
                {ranked && allSame && <span className="rank rank-tie">Same exposure</span>}
              </header>
              <p className="compare-time">Depart {formatIST(c.departureAt)}</p>
              <dl>
                <div><dt>High</dt><dd className={c.estimatedHighExposureKm > 0 ? "v-high" : undefined}>{formatKm(c.estimatedHighExposureKm)}</dd></div>
                <div><dt>Moderate</dt><dd className={c.moderateExposureKm > 0 ? "v-moderate" : undefined}>{formatKm(c.moderateExposureKm)}</dd></div>
                <div><dt>Unknown</dt><dd>{formatKm(c.unknownKm)}</dd></div>
                <div><dt>Coverage</dt><dd>{c.coveragePct}%</dd></div>
                <div><dt>Duration</dt><dd>{formatDuration(c.durationMin)}</dd></div>
              </dl>
              <BandChip value={c.worstBand} />
              {onPick && !current && (
                <button className="btn btn-secondary btn-block" onClick={() => onPick(c.departureAt)}>
                  View this window
                </button>
              )}
              {current && <p className="current-label">Showing this window</p>}
            </article>
          );
        })}
      </div>
    </div>
  );
}

export default function AssessmentView({ a, onPickWindow, highlightSegmentId }) {
  const [selected, setSelected] = useState(highlightSegmentId || null);
  useEffect(() => { if (highlightSegmentId) setSelected(highlightSegmentId); }, [highlightSegmentId]);
  // Age of the oldest segment forecast, so one stale segment is not hidden by fresh ones.
  const oldestRetrieved = a.segments
    .map((s) => s.retrievedAt).filter(Boolean)
    .sort((x, y) => new Date(x) - new Date(y))[0];

  return (
    <>
      <div className="route-meta">
        <span><strong>{formatKm(a.distanceKm)}</strong> · about {formatDuration(a.durationMin)}</span>
        <span>Departs {formatIST(a.departureAt)}</span>
        <ForecastAge retrievedAt={oldestRetrieved} stale={a.stale} />
        <span className="muted">Assessed {formatIST(a.generatedAt)}</span>
        {a.simulated && <span className="badge badge-replay">SIMULATED data</span>}
        {a.mode === 'PROVIDER_ONLY' && <span className="badge badge-off">Forecast rules only (no ML)</span>}
      </div>

      <SummaryStrip a={a} />

      <section className="map-section">
        <RouteMap assessment={a} selectedId={selected} onSelect={setSelected} />
        <Legend />
      </section>

      <section className="card">
        <h2>Segments along the route</h2>
        <p className="muted small">
          Each segment is about {Math.round(a.segments[0]?.lengthKm || 10)} km. Select a row or a map segment to highlight it.
        </p>
        <SegmentList segments={a.segments} selectedId={selected} onSelect={setSelected} />
      </section>

      {a.comparisonOptions?.length > 0 && (
        <section className="card">
          <h2>Compare departure windows</h2>
          <p className="muted small">Same route, departing at the selected time, 1 hour later and 2 hours later.</p>
          <ComparisonCards
            options={a.comparisonOptions}
            ranked={a.comparisonRanked}
            currentDepartureAt={a.departureAt}
            onPick={onPickWindow}
          />
        </section>
      )}
    </>
  );
}
