// UTC in storage, IST in the UI. All display goes through these helpers.
const TZ = 'Asia/Kolkata';

const fmtFull = new Intl.DateTimeFormat('en-IN', {
  timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short',
  hour: '2-digit', minute: '2-digit', hour12: false,
});
const fmtTime = new Intl.DateTimeFormat('en-IN', {
  timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false,
});

export function formatIST(iso) {
  if (!iso || Number.isNaN(new Date(iso).getTime())) return '–';
  return `${fmtFull.format(new Date(iso))} IST`;
}

export function formatTimeIST(iso) {
  if (!iso || Number.isNaN(new Date(iso).getTime())) return '–';
  return fmtTime.format(new Date(iso));
}

function istParts(date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(date);
  const get = (t) => parts.find((p) => p.type === t).value;
  return { y: get('year'), mo: get('month'), d: get('day'), h: get('hour'), mi: get('minute') };
}

/** Date -> "YYYY-MM-DDTHH:mm:00+05:30" */
export function toISTIso(date) {
  const p = istParts(date);
  return `${p.y}-${p.mo}-${p.d}T${p.h}:${p.mi}:00+05:30`;
}

/** ISO string -> value for <input type="datetime-local"> in IST */
export function isoToInputIST(iso) {
  const p = istParts(new Date(iso));
  return `${p.y}-${p.mo}-${p.d}T${p.h}:${p.mi}`;
}

/** <input type="datetime-local"> value (read as IST) -> ISO 8601 with offset */
export function inputISTToIso(value) {
  return `${value}:00+05:30`;
}

/** Tomorrow at the given IST hour. */
export function tomorrowAtIST(hour = 6) {
  const p = istParts(new Date(Date.now() + 24 * 3600 * 1000));
  return `${p.y}-${p.mo}-${p.d}T${String(hour).padStart(2, '0')}:00:00+05:30`;
}

export function minutesAgo(iso) {
  const t = iso ? new Date(iso).getTime() : NaN;
  if (Number.isNaN(t)) return null;
  return Math.max(0, Math.round((Date.now() - t) / 60000));
}

export function formatAge(iso) {
  const m = minutesAgo(iso);
  if (m == null) return 'unknown';
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h} h ${m % 60} min ago` : `${Math.floor(h / 24)} d ago`;
}
