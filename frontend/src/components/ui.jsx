import { BANDS, band } from '../lib/risk.js';
import { formatAge, minutesAgo } from '../lib/time.js';

export function BandChip({ value, size }) {
  const b = band(value);
  return (
    <span className={`chip chip-${(value || 'UNKNOWN').toLowerCase()} ${size === 'lg' ? 'chip-lg' : ''}`}>
      <span className="chip-dot" style={{ background: b.color }} aria-hidden="true" />
      {b.label}
    </span>
  );
}

export function Legend() {
  return (
    <div className="legend" aria-label="Map legend">
      {Object.entries(BANDS).map(([key, b]) => (
        <div className="legend-item" key={key}>
          <span
            className={`legend-swatch ${key === 'UNKNOWN' ? 'legend-dashed' : ''}`}
            style={{ '--c': b.color }}
            aria-hidden="true"
          />
          <span>
            <strong>{b.short}</strong> <span className="muted">· {b.range}</span>
          </span>
        </div>
      ))}
      <p className="legend-note">Application-defined weather bands from forecast visibility. Not driving-safety thresholds.</p>
    </div>
  );
}

const STALE_MIN = 60;

export function ForecastAge({ retrievedAt, stale }) {
  const isStale = stale ?? (minutesAgo(retrievedAt) ?? Infinity) > STALE_MIN;
  return (
    <span className={`age ${isStale ? 'age-stale' : ''}`}>
      Forecast retrieved {formatAge(retrievedAt)}
      {isStale && <strong> · Stale, reassess before travel</strong>}
    </span>
  );
}

export function Spinner({ label = 'Loading' }) {
  return (
    <div className="spinner-wrap" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      <span>{label}…</span>
    </div>
  );
}

export function ErrorBox({ error, onRetry, children }) {
  return (
    <div className="error-box" role="alert">
      <strong>Something went wrong.</strong> {error?.message || String(error)}
      <div className="error-actions">
        {onRetry && <button className="btn btn-secondary" onClick={onRetry}>Try again</button>}
        {children}
      </div>
    </div>
  );
}

export function Disclaimer() {
  return (
    <p className="disclaimer">
      FogGuard estimates weather-related exposure, not accident probability. It is not a navigation or emergency
      system. Lower exposure does not mean the route is safe. Follow official advisories and actual road conditions.
    </p>
  );
}
