// In-browser mock backend that follows the team API contract (docs/api-contract.md).
// Everything here is SIMULATED: route geometry, forecasts and alerts.
// Saved journeys and alerts live in localStorage so they survive a page reload.

import { toISTIso } from '../lib/time.js';

const LATENCY_MS = 500;
const AVG_SPEED_KMH = 78;
const HORIZON_DAYS = 7;
const STORE_KEY = 'fogguard-mock-v1';

export const LOCATIONS = [
  { id: 'DEL', name: 'New Delhi', lat: 28.6129, lon: 77.2295 },
  { id: 'AGR', name: 'Agra', lat: 27.1767, lon: 78.0081 },
  { id: 'JAI', name: 'Jaipur', lat: 26.9124, lon: 75.7873 },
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

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const wait = (ms = LATENCY_MS) => new Promise((r) => setTimeout(r, ms));
const clone = (x) => JSON.parse(JSON.stringify(x));

// ---------- persistence ----------
function load() {
  try {
    return JSON.parse(localStorage.getItem(STORE_KEY)) || { journeys: [], alerts: [] };
  } catch {
    return { journeys: [], alerts: [] };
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
    segments.push({
      id: `S${String(i + 1).padStart(2, '0')}`,
      geometry: { type: 'LineString', coordinates: toLonLat(sliceRoute(points, cum, startKm, endKm)) },
      startKm: +startKm.toFixed(1),
      lengthKm: +segLen.toFixed(1),
      eta: toISTIso(etaDate),
      visibilityM: vis,
      riskBand,
      reason: reason || reasonFor(riskBand, vis, validAt),
      source: vis == null ? 'none' : 'Open-Meteo hourly (SIMULATED)',
      forecastValidAt: vis == null ? null : validAt.toISOString(),
      retrievedAt,
    });
  }
  return { segments, total, durationMin, allPoints: points };
}

function assess(originId, destinationId, departureAt) {
  if (!originId || !destinationId) throw new ApiError(400, 'Choose both an origin and a destination.');
  if (originId === destinationId) throw new ApiError(400, 'Origin and destination must be different.');
  const route = getRoute(originId, destinationId);
  if (!route) throw new ApiError(422, 'This origin/destination pair is not a supported corridor yet.');
  const dep = new Date(departureAt);
  if (Number.isNaN(dep.getTime())) throw new ApiError(400, 'Departure time is not valid.');
  if (dep.getTime() < Date.now() - 15 * 60000) throw new ApiError(400, 'Departure time must be in the future.');

  const retrievedAt = new Date(Date.now() - 7 * 60000).toISOString();
  const { segments, total, durationMin, allPoints } = buildSegments(route, departureAt, retrievedAt);
  const summary = summarise(segments);

  const comparisonOptions = [0, 60, 120].map((offset) => {
    const d = toISTIso(new Date(dep.getTime() + offset * 60000));
    const alt = buildSegments(route, d, retrievedAt);
    const s = summarise(alt.segments);
    const worst = [...alt.segments].sort((a, b) => (a.visibilityM ?? Infinity) - (b.visibilityM ?? Infinity))[0];
    return {
      departureAt: d,
      offsetMin: offset,
      durationMin: alt.durationMin,
      estimatedHighExposureKm: s.estimatedHighExposureKm,
      moderateExposureKm: s.moderateExposureKm,
      unknownKm: s.unknownKm,
      coveragePct: s.coveragePct,
      worstBand: s.worstBand,
      worstSegmentId: worst?.visibilityM == null ? null : worst.id,
      worstVisibilityM: worst?.visibilityM ?? null,
    };
  });

  const ranked = comparisonOptions.every((c) => c.coveragePct >= 100);
  if (ranked) {
    [...comparisonOptions]
      .sort((a, b) => a.estimatedHighExposureKm - b.estimatedHighExposureKm || a.moderateExposureKm - b.moderateExposureKm)
      .forEach((c, i) => { c.rank = i + 1; });
  } else {
    comparisonOptions.forEach((c) => { c.rank = null; });
  }

  const o = LOCATIONS.find((l) => l.id === originId);
  const de = LOCATIONS.find((l) => l.id === destinationId);
  return {
    originId,
    destinationId,
    originName: o.name,
    destinationName: de.name,
    departureAt: toISTIso(dep),
    routeGeometry: { type: 'LineString', coordinates: toLonLat(allPoints) },
    distanceKm: +total.toFixed(1),
    durationMin,
    segments,
    summary,
    comparisonOptions,
    comparisonRanked: ranked,
    mode: 'PROVIDER_ONLY',
    simulated: true,
    generatedAt: new Date().toISOString(),
  };
}

function journeyStatus(j) {
  if (j.status === 'CANCELLED') return 'CANCELLED';
  const end = new Date(j.assessment.departureAt).getTime() + j.assessment.durationMin * 60000;
  if (Date.now() > end) return 'COMPLETED';
  return j.status;
}

function journeySummary(j, db) {
  const status = journeyStatus(j);
  return {
    journeyId: j.journeyId,
    originName: j.assessment.originName,
    destinationName: j.assessment.destinationName,
    departureAt: j.assessment.departureAt,
    distanceKm: j.assessment.distanceKm,
    status,
    monitoringEnabled: j.monitoringEnabled && status === 'PLANNED',
    emailSubscription: j.emailSubscription,
    lastCheckedAt: j.lastCheckedAt,
    summary: j.assessment.summary,
    openAlerts: db.alerts.filter((a) => a.journeyId === j.journeyId && a.status === 'NEW').length,
  };
}

// ---------- endpoints ----------
export const mockApi = {
  async health() {
    await wait(150);
    return { status: 'UP', version: 'mock-0.1', weather: 'SIMULATED', inference: 'UNAVAILABLE', mock: true };
  },

  async locations() {
    await wait(150);
    return clone(LOCATIONS);
  },

  async assess({ originId, destinationId, departureAt }) {
    await wait();
    return assess(originId, destinationId, departureAt);
  },

  async saveJourney({ originId, destinationId, departureAt, monitoringEnabled, alertEmail }) {
    await wait();
    const assessment = assess(originId, destinationId, departureAt);
    const db = load();
    const journeyId = `J-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
    db.journeys.push({
      journeyId,
      status: 'PLANNED',
      monitoringEnabled: !!monitoringEnabled,
      emailSubscription: alertEmail ? 'PENDING_CONFIRMATION' : null,
      createdAt: new Date().toISOString(),
      lastCheckedAt: assessment.generatedAt,
      replayStep: 0,
      assessment,
    });
    save(db);
    return { journeyId, status: 'PLANNED', monitoringEnabled: !!monitoringEnabled };
  },

  async listJourneys() {
    await wait(300);
    const db = load();
    return db.journeys.map((j) => journeySummary(j, db));
  },

  async getJourney(id) {
    await wait(300);
    const db = load();
    const j = db.journeys.find((x) => x.journeyId === id);
    if (!j) throw new ApiError(404, 'Journey not found.');
    return { ...journeySummary(j, db), assessment: clone(j.assessment) };
  },

  async patchJourney(id, patch) {
    await wait(300);
    const db = load();
    const j = db.journeys.find((x) => x.journeyId === id);
    if (!j) throw new ApiError(404, 'Journey not found.');
    if (patch.status === 'CANCELLED') {
      j.status = 'CANCELLED';
      j.monitoringEnabled = false;
    }
    if (typeof patch.monitoringEnabled === 'boolean') j.monitoringEnabled = patch.monitoringEnabled;
    save(db);
    return journeySummary(j, db);
  },

  async journeyAlerts(id) {
    await wait(200);
    return load().alerts.filter((a) => a.journeyId === id);
  },

  async allAlerts() {
    await wait(200);
    const db = load();
    return db.alerts.map((a) => {
      const j = db.journeys.find((x) => x.journeyId === a.journeyId);
      return { ...a, originName: j?.assessment.originName, destinationName: j?.assessment.destinationName };
    });
  },

  async ackAlert(id) {
    await wait(200);
    const db = load();
    const a = db.alerts.find((x) => x.id === id);
    if (!a) throw new ApiError(404, 'Alert not found.');
    a.status = 'ACKNOWLEDGED';
    a.acknowledgedAt = new Date().toISOString();
    save(db);
    return a;
  },

  /**
   * Deterministic replay of a scheduled recheck (mock only, always labelled REPLAY in the UI).
   * First run: one segment's forecast worsens by one band and one alert is recorded.
   * Later runs: same forecast again, so the duplicate alert is suppressed.
   */
  async replayRecheck(id) {
    await wait();
    const db = load();
    const j = db.journeys.find((x) => x.journeyId === id);
    if (!j) throw new ApiError(404, 'Journey not found.');
    if (journeyStatus(j) !== 'PLANNED' || !j.monitoringEnabled) {
      throw new ApiError(409, 'Monitoring is off for this journey, so no recheck runs.');
    }
    const now = new Date().toISOString();
    j.lastCheckedAt = now;

    if (j.replayStep > 0) {
      save(db);
      return { created: false, message: 'Recheck complete: forecast unchanged, duplicate alert suppressed.' };
    }

    const segs = j.assessment.segments;
    const target = segs
      .filter((s) => s.riskBand === 'MODERATE' || s.riskBand === 'LOWER')
      .sort((a, b) => a.visibilityM - b.visibilityM)[0];
    if (!target) {
      save(db);
      return { created: false, message: 'Recheck complete: no segment can worsen further.' };
    }
    const previousBand = target.riskBand;
    const newVis = previousBand === 'MODERATE' ? 150 : 600;
    const newBand = bandFor(newVis);
    target.visibilityM = newVis;
    target.riskBand = newBand;
    target.reason = `Updated forecast: visibility dropped to ${newVis} m near the estimated arrival time (REPLAY).`;
    target.retrievedAt = now;
    j.assessment.summary = summarise(segs);
    j.replayStep = 1;

    const key = `${j.journeyId}:${target.id}:${previousBand}->${newBand}`;
    if (!db.alerts.some((a) => a.key === key)) {
      db.alerts.push({
        id: `A-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
        key,
        journeyId: j.journeyId,
        segmentId: target.id,
        segmentStartKm: target.startKm,
        previousBand,
        newBand,
        createdAt: now,
        status: 'NEW',
        reason: `Forecast visibility near km ${Math.round(target.startKm)} fell to ${newVis} m.`,
        source: 'Open-Meteo hourly (SIMULATED)',
        replay: true,
      });
    }
    save(db);
    return { created: true, message: `Alert recorded: ${target.id} moved from ${previousBand} to ${newBand}.` };
  },
};
