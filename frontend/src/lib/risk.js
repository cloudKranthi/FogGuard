// Visual mapping only. The backend is the source of truth for every band.
export const BANDS = {
  HIGH: { label: 'High exposure', short: 'High', color: '#c62828', range: 'below 200 m' },
  MODERATE: { label: 'Moderate exposure', short: 'Moderate', color: '#e08600', range: '200 to 999 m' },
  LOWER: { label: 'Lower exposure', short: 'Lower', color: '#2e7d32', range: '1,000 m or more' },
  UNKNOWN: { label: 'Unknown', short: 'Unknown', color: '#7b8794', range: 'no forecast or expired' },
};

export const BAND_ORDER = ['HIGH', 'MODERATE', 'UNKNOWN', 'LOWER'];

export function band(b) {
  return BANDS[b] || BANDS.UNKNOWN;
}

export function formatKm(km) {
  if (km == null || Number.isNaN(km)) return '–';
  return `${km.toFixed(km < 10 ? 1 : 0)} km`;
}

export function formatVisibility(m) {
  if (m == null) return 'Unknown';
  return `${m.toLocaleString('en-IN')} m`;
}

export function formatDuration(min) {
  if (min == null) return '–';
  const total = Math.round(min);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return h ? `${h} h ${m} min` : `${m} min`;
}
