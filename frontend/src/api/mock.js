// In-browser mock of the Spring Boot API (backend/src/main/java/com/example/fogguard).
// It answers the same paths with the same JSON shapes (records in backend dto/*), including
// JWT-style auth, so client.js runs the exact same code in mock and live mode.
// Everything here is SIMULATED: route geometry, forecasts, users and alerts.
// Data lives in localStorage so it survives a page reload.

const LATENCY_MS = 500;
const AVG_SPEED_KMH = 78;
const HORIZON_DAYS = 7;
const STORE_KEY = 'fogguard-mock-v2';

export const LOCATIONS = [
  { id: 'DEL', name: 'New Delhi', lat: 28.6129, lon: 77.2295, aliases: ['delhi', 'new delhi'] },
  { id: 'AGR', name: 'Agra', lat: 27.1767, lon: 78.0081, aliases: ['agra'] },
  { id: 'JAI', name: 'Jaipur', lat: 26.9124, lon: 75.7873, aliases: ['jaipur'] },
];

// [lat, lon] waypoints. Simulated geometry, roughly along the Yamuna Expressway / NH48.
const ROUTES = {
  'DEL-AGR': {
    points: [
      [28.6129, 77.2295], [28.5706, 77.3218], [28.5355, 77.391], [28.4744, 77.504],
      [28.3, 77.55], [28.13, 77.56], [27.95, 77.6], [27.82, 77.63], [27.6, 77.66],
      [27.4924, 77.6737], [27.35, 77.8], [27.25, 77.9], [27.1767, 78.0081],
    ],
    fogPockets: [0.35, 0.62],
    unknownAt: null,
  },
  'DEL-JAI': {
    points: [
      [28.6129, 77.2295], [28.55, 77.12], [28.4595, 77.0266], [28.36, 76.94],
      [28.21, 76.8], [28.05, 76.55], [27.89, 76.28], [27.65, 76.13], [27.39, 75.96],
      [27.15, 75.87], [26.9124, 75.7873],
    ],
    fogPockets: [0.25, 0.78],
    unknownAt: 0.55, // one grid cell with no forecast, to demo Unknown + "not ranked"
  },
};

// Relative fog intensity by IST hour (prototype curve, peaks around dawn).
const HOUR_FOG = [
  0.5, 0.55, 0.6, 0.7, 0.8, 0.9, 1, 0.95, 0.7, 0.45, 0.2, 0.05,
  0, 0, 0, 0, 0, 0.05, 0.1, 0.15, 0.2, 0.3, 0.38, 0.45,
];

// Thrown inside the mock; turned into an ErrorResponse body like GlobalExceptionHandler's.
class MockHttpError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
const ApiError = MockHttpError;

const wait = (ms = LATENCY_MS) => new Promise((r) => setTimeout(r, ms));
const clone = (x) => JSON.parse(JSON.stringify(x));
const EMPTY_DB = () => ({ users: [], journeys: [], alerts: [] });

// ---------- persistence ----------
function load() {
  try {
    return { ...EMPTY_DB(), ...JSON.parse(localStorage.getItem(STORE_KEY)) };
  } catch {
    return EMPTY_DB();
  }
}
function save(db) {
  localStorage.setItem(STORE_KEY, JSON.stringify(db));
}
export function resetMockData() {
  localStorage.removeItem(STORE_KEY);
}

// ---------- geometry ----------
function haversineKm([lat1, lon1], [lat2, lon2]) {
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

function getRoute(originId, destinationId) {
  const fwd = ROUTES[`${originId}-${destinationId}`];
  if (fwd) return { ...fwd, points: fwd.points };
  const rev = ROUTES[`${destinationId}-${originId}`];
  if (rev) {
    return {
      points: [...rev.points].reverse(),
      fogPockets: rev.fogPockets.map((f) => 1 - f),
      unknownAt: rev.unknownAt == null ? null : 1 - rev.unknownAt,
    };
  }
  return null;
}

function pointAt(points, cum, km) {
  for (let i = 0; i < points.length - 1; i++) {
    if (km <= cum[i + 1] || i === points.length - 2) {
      const t = cum[i + 1] === cum[i] ? 0 : (km - cum[i]) / (cum[i + 1] - cum[i]);
      const [a, b] = [points[i], points[i + 1]];
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    }
  }
  return points[points.length - 1];
}

function sliceRoute(points, cum, startKm, endKm) {
  const out = [pointAt(points, cum, startKm)];
  for (let i = 0; i < points.length; i++) {
    if (cum[i] > startKm && cum[i] < endKm) out.push(points[i]);
  }
  out.push(pointAt(points, cum, endKm));
  return out;
}

const toLonLat = (pts) => pts.map(([lat, lon]) => [+lon.toFixed(5), +lat.toFixed(5)]);

// ---------- rules ----------
function bandFor(visibilityM) {
  if (visibilityM == null) return 'UNKNOWN';
  if (visibilityM < 200) return 'HIGH';
  if (visibilityM < 1000) return 'MODERATE';
  return 'LOWER';
}

function istHour(date) {
  // IST = UTC + 5:30, no DST
  const min = (date.getUTCHours() * 60 + date.getUTCMinutes() + 330) % 1440;
  return min / 60;
}

function fogAt(hourFrac) {
  const h0 = Math.floor(hourFrac) % 24;
  const h1 = (h0 + 1) % 24;
  const t = hourFrac - Math.floor(hourFrac);
  return HOUR_FOG[h0] * (1 - t) + HOUR_FOG[h1] * t;
}

function pocketFactor(frac, pockets) {
  const bump = Math.max(0, ...pockets.map((p) => Math.exp(-(((frac - p) / 0.07) ** 2))));
  return 0.35 + 0.65 * bump;
}

function simulatedVisibility(hourFrac, frac, pockets) {
  const intensity = Math.min(1, fogAt(hourFrac) * pocketFactor(frac, pockets));
  const v = 4000 * (1 - intensity) ** 2.2 + 60;
  return Math.round(v / 10) * 10;
}

function reasonFor(bandName, vis, validAt) {
  const t = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(validAt));
  if (bandName === 'UNKNOWN') return 'No forecast available for this location at the estimated arrival time.';
  return `Forecast visibility ${vis.toLocaleString('en-IN')} m for the hour valid ${t} IST, near the estimated arrival time.`;
}

function summarise(segments) {
  const sum = (b) => segments.filter((s) => s.riskBand === b).reduce((a, s) => a + s.lengthKm, 0);
  const total = segments.reduce((a, s) => a + s.lengthKm, 0);
  const high = sum('HIGH');
  const mod = sum('MODERATE');
  const unknown = sum('UNKNOWN');
  let worstBand = 'LOWER';
  if (high > 0) worstBand = 'HIGH';
  else if (mod > 0) worstBand = 'MODERATE';
  else if (unknown > 0) worstBand = 'UNKNOWN'; // unknown never means low
  return {
    estimatedHighExposureKm: +high.toFixed(1),
    moderateExposureKm: +mod.toFixed(1),
    unknownKm: +unknown.toFixed(1),
    coveragePct: +(((total - unknown) / total) * 100).toFixed(1),
    worstBand,
  };
}

function buildSegments(route, departureAt, retrievedAt) {
  const { points, fogPockets, unknownAt } = route;
  const cum = [0];
  for (let i = 1; i < points.length; i++) cum.push(cum[i - 1] + haversineKm(points[i - 1], points[i]));
  const total = cum[cum.length - 1];
  const n = Math.min(30, Math.max(1, Math.round(total / 10)));
  const segLen = total / n;
  const durationMin = Math.round((total / AVG_SPEED_KMH) * 60);
  const dep = new Date(departureAt).getTime();
  const horizon = Date.now() + HORIZON_DAYS * 24 * 3600 * 1000;
  const unknownIdx = unknownAt == null ? -1 : Math.floor(unknownAt * n);

  const segments = [];
  for (let i = 0; i < n; i++) {
    const startKm = i * segLen;
    const endKm = (i + 1) * segLen;
    const midKm = (startKm + endKm) / 2;
    const etaDate = new Date(dep + (midKm / total) * durationMin * 60000);
    // Hourly forecast slot containing the ETA. IST whole hours fall at hh:30 UTC.
    const validAt = new Date(Math.floor((etaDate.getTime() - 1800000) / 3600000) * 3600000 + 1800000);
    let vis = simulatedVisibility(istHour(etaDate), midKm / total, fogPockets);
    let reason;
    if (i === unknownIdx) vis = null;
    if (etaDate.getTime() > horizon) {
      vis = null;
      reason = `Estimated arrival is beyond the ${HORIZON_DAYS}-day forecast horizon.`;
    }
    const riskBand = bandFor(vis);
    const [midLat, midLon] = pointAt(points, cum, midKm);
    segments.push({
      id: `S${i + 1}`,
      segmentIndex: i,
      lengthKm: +segLen.toFixed(1),
      geometry: { type: 'LineString', coordinates: toLonLat(sliceRoute(points, cum, startKm, endKm)) },
      lat: +midLat.toFixed(5),
      lon: +midLon.toFixed(5),
      eta: etaDate.toISOString(),
      visibilityM: vis,
      riskBand,
      reason: reason || reasonFor(riskBand, vis, validAt),
      source: vis == null ? 'none' : 'Open-Meteo hourly (SIMULATED)',
      forecastValidAt: vis == null ? null : validAt.toISOString(),
      retrievedAt,
      modelProbability: null,
      modelVersion: null,
    });
  }
  return { segments, total, durationMin, allPoints: points };
}

function geocode(text) {
  const q = String(text || '').trim().toLowerCase();
  if (!q) throw new ApiError(400, 'Location is required', 'BAD_REQUEST');
  const hit = LOCATIONS.find((l) => l.aliases.includes(q) || l.name.toLowerCase() === q);
  if (!hit) throw new ApiError(400, `Location not found: ${text}`, 'BAD_REQUEST');
  return hit;
}

function requireAssessBody(body) {
  const errors = {};
  if (!body?.source?.trim()) errors.source = 'must not be blank';
  if (!body?.destination?.trim()) errors.destination = 'must not be blank';
  const dep = new Date(body?.departureAt);
  if (!body?.departureAt || Number.isNaN(dep.getTime())) errors.departureAt = 'must not be null';
  else if (dep.getTime() <= Date.now()) errors.departureAt = 'must be a future date';
  if (Object.keys(errors).length) {
    const e = new ApiError(400, 'Validation failed', 'VALIDATION_ERROR');
    e.errors = errors;
    throw e;
  }
  return dep;
}

// Mirrors AssessmentService.assess -> AssessmentResponse.
function assess(body) {
  const dep = requireAssessBody(body);
  const o = geocode(body.source);
  const de = geocode(body.destination);
  if (o.id === de.id) throw new ApiError(400, 'Source and destination must be different', 'BAD_REQUEST');
  const route = getRoute(o.id, de.id);
  if (!route) throw new ApiError(400, 'Demo data only covers Delhi–Agra and Delhi–Jaipur (either direction).', 'BAD_REQUEST');

  const retrievedAt = new Date(Date.now() - 7 * 60000).toISOString();
  const { segments, total, durationMin, allPoints } = buildSegments(route, dep.toISOString(), retrievedAt);
  const summary = summarise(segments);

  const comparisonOptions = [0, 1, 2].map((hour) => {
    const d = new Date(dep.getTime() + hour * 3600000).toISOString();
    const s = summarise(buildSegments(route, d, retrievedAt).segments);
    return {
      departureAt: d,
      estimatedHighExposureKm: s.estimatedHighExposureKm,
      moderateExposureKm: s.moderateExposureKm,
      unknownKm: s.unknownKm,
      coveragePct: s.coveragePct,
      durationMin,
    };
  });

  // Same rule as DepartureComparisonService: rank only when every window has full coverage.
  const comparisonRankable = comparisonOptions.every((c) => c.unknownKm <= 0.000001 && c.coveragePct >= 99.999999);
  const recommendedDepartureAt = comparisonRankable
    ? [...comparisonOptions].sort((a, b) =>
      a.estimatedHighExposureKm - b.estimatedHighExposureKm
      || a.moderateExposureKm - b.moderateExposureKm
      || a.departureAt.localeCompare(b.departureAt))[0].departureAt
    : null;

  return {
    origin: { name: o.name, lat: o.lat, lon: o.lon },
    destination: { name: de.name, lat: de.lat, lon: de.lon },
    departureAt: dep.toISOString(),
    generatedAt: new Date().toISOString(),
    dataMode: 'MOCK',
    assessmentMode: 'PROVIDER_ONLY',
    geometry: { type: 'LineString', coordinates: toLonLat(allPoints) },
    distanceKm: +total.toFixed(1),
    durationMin,
    segments,
    summary,
    comparisonOptions,
    comparisonRankable,
    recommendedDepartureAt,
  };
}

// crypto.randomUUID / crypto.subtle exist only on https or localhost. A phone opening the
// dev server by LAN IP has neither, so fall back to getRandomValues and a plain hash (mock only).
function uuid() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

// ---------- users (mock auth: password hashed with SHA-256 + salt, token = "mock.<userId>") ----------
async function hashPassword(password, salt) {
  const data = new TextEncoder().encode(`${salt}:${password}`);
  if (!globalThis.crypto?.subtle) {
    let h = 0x811c9dc5; // FNV-1a, mock-only fallback on insecure origins
    for (const x of data) h = Math.imul(h ^ x, 0x01000193) >>> 0;
    return `fnv-${h.toString(16)}`;
  }
  const buf = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const userResponse = (u) => ({ id: u.id, name: u.name, email: u.email, role: 'USER', emailVerified: false });
const authResponse = (u) => ({
  token: `mock.${u.id}`, tokenType: 'Bearer', userId: u.id, name: u.name, email: u.email, emailVerified: false,
});

function currentUser(db, headers) {
  const auth = headers?.Authorization || '';
  const m = /^Bearer mock\.(.+)$/.exec(auth);
  const user = m && db.users.find((u) => u.id === m[1]);
  if (!user) throw new ApiError(401, 'Authentication required', 'UNAUTHORIZED');
  return user;
}

// ---------- journeys ----------
function journeyStatus(j) {
  if (j.status === 'CANCELLED') return 'CANCELLED';
  if (Date.now() > new Date(j.estimatedCompletionAt).getTime()) return 'COMPLETED';
  return 'PLANNED';
}

// Mirrors JourneyResponse.
function journeyResponse(j) {
  const status = journeyStatus(j);
  return {
    journeyId: j.journeyId,
    source: j.source,
    destination: j.destination,
    departureAt: j.departureAt,
    estimatedCompletionAt: j.estimatedCompletionAt,
    status,
    monitoringEnabled: j.monitoringEnabled && status === 'PLANNED',
    emailAlertsEnabled: j.emailAlertsEnabled,
    lastCheckedAt: j.lastCheckedAt,
    worstBand: j.assessment.summary.worstBand,
    coveragePct: j.assessment.summary.coveragePct,
    dataMode: 'MOCK',
  };
}
const journeyDetail = (j) => ({ journey: journeyResponse(j), assessment: clone(j.assessment) });

function ownJourney(db, user, id) {
  const j = db.journeys.find((x) => x.journeyId === id && x.userId === user.id);
  if (!j) throw new ApiError(404, 'Journey not found', 'NOT_FOUND');
  return j;
}

const publicAlert = ({ key, ...a }) => a; // eslint-disable-line no-unused-vars

/**
 * Deterministic replay of a scheduled recheck (mock only, labelled REPLAY in the UI).
 * First run: one segment's forecast worsens by one band and one alert is recorded.
 * Later runs: same forecast again, so the duplicate alert is suppressed.
 */
function replayRecheck(db, j) {
  if (journeyStatus(j) !== 'PLANNED' || !j.monitoringEnabled) {
    throw new ApiError(409, 'Monitoring is off for this journey, so no recheck runs.', 'CONFLICT');
  }
  const now = new Date().toISOString();
  j.lastCheckedAt = now;
  if (j.replayStep > 0) return { created: false, message: 'Recheck complete: forecast unchanged, duplicate alert suppressed.' };

  const segs = j.assessment.segments;
  const target = segs
    .filter((s) => s.riskBand === 'MODERATE' || s.riskBand === 'LOWER')
    .sort((a, b) => a.visibilityM - b.visibilityM)[0];
  if (!target) return { created: false, message: 'Recheck complete: no segment can worsen further.' };

  const previousBand = target.riskBand;
  const newVis = previousBand === 'MODERATE' ? 150 : 600;
  const newBand = bandFor(newVis);
  Object.assign(target, {
    visibilityM: newVis,
    riskBand: newBand,
    reason: `Updated forecast: visibility dropped to ${newVis} m near the estimated arrival time (REPLAY).`,
    retrievedAt: now,
  });
  j.assessment.summary = summarise(segs);
  j.replayStep = 1;

  const key = `${j.journeyId}:${target.id}:${previousBand}->${newBand}`;
  if (!db.alerts.some((a) => a.key === key)) {
    db.alerts.push({
      id: uuid(),
      key,
      journeyId: j.journeyId,
      segmentId: target.id,
      previousBand,
      newBand,
      createdAt: now,
      status: 'UNREAD',
      reason: `Forecast visibility on segment ${target.id} fell to ${newVis} m near the estimated arrival time.`,
      source: 'Open-Meteo hourly (SIMULATED)',
      dataMode: 'MOCK',
      replay: true, // mock-only field
    });
  }
  return { created: true, message: `Alert recorded: ${target.id} moved from ${previousBand} to ${newBand}.` };
}

// ---------- router ----------
const ROUTES_TABLE = [];
const on = (method, pattern, handler) => {
  const re = new RegExp(`^${pattern.replace(/:\w+/g, '([^/]+)')}$`);
  ROUTES_TABLE.push({ method, re, handler });
};

on('GET', '/health', () => [200, { status: 'DEGRADED', version: 'mock-1.0', database: 'UP', ml: 'DEGRADED', weather: 'UNKNOWN' }]);

on('POST', '/api/auth/register', async ({ db, body }) => {
  const errors = {};
  if (!body?.name?.trim()) errors.name = 'must not be blank';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body?.email || '')) errors.email = 'must be a well-formed email address';
  if (!body?.password || body.password.length < 8 || body.password.length > 72) errors.password = 'size must be between 8 and 72';
  if (Object.keys(errors).length) {
    const e = new ApiError(400, 'Validation failed', 'VALIDATION_ERROR');
    e.errors = errors;
    throw e;
  }
  const email = body.email.trim().toLowerCase();
  if (db.users.some((u) => u.email === email)) throw new ApiError(409, 'Email is already registered', 'CONFLICT');
  const salt = uuid();
  const user = { id: uuid(), name: body.name.trim(), email, salt, hash: await hashPassword(body.password, salt) };
  db.users.push(user);
  return [201, authResponse(user)];
});

on('POST', '/api/auth/login', async ({ db, body }) => {
  const email = String(body?.email || '').trim().toLowerCase();
  const user = db.users.find((u) => u.email === email);
  if (!user || (await hashPassword(body?.password || '', user.salt)) !== user.hash) {
    throw new ApiError(401, 'Invalid email or password', 'UNAUTHORIZED');
  }
  return [200, authResponse(user)];
});

on('GET', '/api/auth/me', ({ user }) => [200, userResponse(user())]);

on('POST', '/api/journeys/assess', ({ body }) => [200, assess(body)]);

on('POST', '/api/journeys', ({ db, user, body }) => {
  const u = user();
  const assessment = assess(body);
  const j = {
    journeyId: uuid(),
    userId: u.id,
    source: body.source.trim(),
    destination: body.destination.trim(),
    departureAt: assessment.departureAt,
    estimatedCompletionAt: new Date(new Date(assessment.departureAt).getTime() + assessment.durationMin * 60000).toISOString(),
    status: 'PLANNED',
    monitoringEnabled: !!body.monitoringEnabled,
    emailAlertsEnabled: !!body.emailAlertsEnabled,
    lastCheckedAt: assessment.generatedAt,
    replayStep: 0,
    assessment,
  };
  db.journeys.push(j);
  return [201, journeyDetail(j)];
});

on('GET', '/api/journeys', ({ db, user }) => {
  const u = user();
  return [200, db.journeys.filter((j) => j.userId === u.id).map(journeyResponse)];
});

on('GET', '/api/journeys/:id', ({ db, user, params: [id] }) => [200, journeyDetail(ownJourney(db, user(), id))]);

on('PATCH', '/api/journeys/:id', ({ db, user, params: [id], body }) => {
  const j = ownJourney(db, user(), id);
  if (journeyStatus(j) !== 'PLANNED') throw new ApiError(409, 'Completed or cancelled journeys cannot be updated', 'CONFLICT');
  if (body?.status != null && body.status !== 'CANCELLED') throw new ApiError(400, 'Only cancellation is allowed', 'BAD_REQUEST');
  if (body?.status == null && typeof body?.monitoringEnabled !== 'boolean') throw new ApiError(400, 'Nothing to update', 'BAD_REQUEST');
  if (body?.status === 'CANCELLED') {
    j.status = 'CANCELLED';
    j.monitoringEnabled = false;
  }
  if (typeof body?.monitoringEnabled === 'boolean') j.monitoringEnabled = body.monitoringEnabled;
  return [200, journeyDetail(j)];
});

on('GET', '/api/journeys/:id/alerts', ({ db, user, params: [id] }) => {
  const j = ownJourney(db, user(), id);
  return [200, db.alerts.filter((a) => a.journeyId === j.journeyId).map(publicAlert)];
});

on('PATCH', '/api/alerts/:id', ({ db, user, params: [id], body }) => {
  const u = user();
  if (body?.status !== 'ACKNOWLEDGED') throw new ApiError(400, 'Only alert acknowledgement is supported', 'BAD_REQUEST');
  const a = db.alerts.find((x) => x.id === id);
  if (!a || !db.journeys.some((j) => j.journeyId === a.journeyId && j.userId === u.id)) {
    throw new ApiError(404, 'Alert not found', 'NOT_FOUND');
  }
  a.status = 'ACKNOWLEDGED';
  return [200, publicAlert(a)];
});

// Mock-only endpoint: not on the real backend.
on('POST', '/mock/journeys/:id/replay-recheck', ({ db, user, params: [id] }) => [200, replayRecheck(db, ownJourney(db, user(), id))]);

/**
 * Same contract as fetch-to-backend: returns { status, data }. Error bodies follow ErrorResponse.
 */
export async function mockRequest(method, path, body, headers = {}) {
  await wait(path === '/health' ? 150 : LATENCY_MS);
  const db = load();
  const route = ROUTES_TABLE.find((r) => r.method === method && r.re.test(path));
  try {
    if (!route) throw new ApiError(404, `No endpoint ${method} ${path}`, 'NOT_FOUND');
    const params = route.re.exec(path).slice(1).map(decodeURIComponent);
    const [status, data] = await route.handler({ db, body: body ? clone(body) : undefined, params, user: () => currentUser(db, headers) });
    save(db);
    return { status, data: clone(data) };
  } catch (e) {
    if (!(e instanceof MockHttpError)) throw e;
    return {
      status: e.status,
      data: {
        status: e.status, code: e.code, message: e.message, requestId: uuid(),
        timestamp: new Date().toISOString(), path, errors: e.errors || null,
      },
    };
  }
}
