// Single entry point for all backend calls. Screens never call fetch directly.
// VITE_USE_MOCK=false sends every call to the Spring Boot API; otherwise the same requests
// go to the in-browser mock (mock.js), which answers with the same JSON shapes.

import { mockRequest, LOCATIONS } from './mock.js';
import { adaptAssessment, adaptJourney, adaptJourneyDetail, adaptAlert } from './adapt.js';

export const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false';
const BASE = import.meta.env.VITE_API_BASE || '';
const TIMEOUT_MS = 20000;
const TOKEN_KEY = 'fogguard-token';

export class ApiError extends Error {
  constructor(status, message, fieldErrors) {
    super(message);
    this.status = status;
    this.fieldErrors = fieldErrors || null;
  }
}

// ---------- token ----------
export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY));

const FIELD_NAMES = { source: 'From', destination: 'To', departureAt: 'Departure', email: 'Email', password: 'Password', name: 'Name' };

function errorFrom(status, data) {
  const fe = data?.errors && Object.keys(data.errors).length ? data.errors : null;
  let msg = data?.message || data?.error || `Request failed (HTTP ${status}).`;
  if (fe) msg = Object.entries(fe).map(([k, v]) => `${FIELD_NAMES[k] || k} ${v}`).join('. ') + '.';
  if (status === 401 && !fe) msg = data?.message && data.message !== 'Unauthorized' ? data.message : 'Please sign in again.';
  if (status >= 500 && !data?.message) msg = 'The FogGuard server had a problem. Try again in a minute.';
  return new ApiError(status, msg, fe);
}

async function liveRequest(method, path, body, headers) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${BASE}${path}`, {
      method,
      headers: { ...headers, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
    });
    const text = await res.text();
    let data = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        // A 2xx with a non-JSON body (proxy page, HTML fallback) is not a valid answer.
        if (res.ok) throw new ApiError(res.status, 'Unexpected response from the server.');
        data = { message: text.slice(0, 200) };
      }
    }
    return { status: res.status, data };
  } catch (e) {
    if (e instanceof ApiError) throw e;
    if (e.name === 'AbortError') throw new ApiError(0, 'The server took too long to respond. Try again.');
    throw new ApiError(0, 'Cannot reach the FogGuard server. Check your connection and try again.');
  } finally {
    clearTimeout(timer);
  }
}

const transport = USE_MOCK ? mockRequest : liveRequest;

async function http(method, path, body, { auth = true } = {}) {
  const token = getToken();
  const headers = auth && token ? { Authorization: `Bearer ${token}` } : {};
  const { status, data } = await transport(method, path, body, headers);
  if (status < 200 || status >= 300) {
    if (status === 401 && auth && token) {
      setToken(null);
      window.dispatchEvent(new Event('fogguard:auth-expired'));
    }
    throw errorFrom(status, data);
  }
  return data;
}

const id = (x) => encodeURIComponent(x);

// Invalid dates become a rejected promise (not a synchronous RangeError) so screens can show them.
function toUtcIso(value) {
  const t = new Date(value).getTime();
  if (!value || Number.isNaN(t)) throw new ApiError(0, 'Pick a valid departure date and time.');
  return new Date(t).toISOString();
}

function session(res) {
  if (!res?.token) throw new ApiError(0, 'Unexpected response from the server.');
  setToken(res.token);
  return { id: res.userId, name: res.name, email: res.email, emailVerified: res.emailVerified };
}

export const api = {
  health: () => http('GET', '/health', null, { auth: false }),

  // Place-name suggestions. The backend geocodes free text, so this list is only a hint.
  // GET /api/locations is permitted in SecurityConfig but has no controller yet.
  locations: () =>
    http('GET', '/api/locations', null, { auth: false })
      .then((list) => (Array.isArray(list) && list.length ? list : LOCATIONS))
      .catch(() => LOCATIONS),

  // ---- auth ----
  async login(email, password) {
    return session(await http('POST', '/api/auth/login', { email, password }, { auth: false }));
  },
  async register(name, email, password) {
    return session(await http('POST', '/api/auth/register', { name, email, password }, { auth: false }));
  },
  me: () => http('GET', '/api/auth/me'),
  logout: () => setToken(null),

  // ---- assessment (public) ----
  assess: async ({ source, destination, departureAt }) =>
    adaptAssessment(await http('POST', '/api/journeys/assess', { source, destination, departureAt: toUtcIso(departureAt) }, { auth: false })),

  // ---- journeys (signed in) ----
  saveJourney: async ({ source, destination, departureAt, monitoringEnabled, emailAlertsEnabled }) =>
    adaptJourneyDetail(await http('POST', '/api/journeys', {
      source, destination, departureAt: toUtcIso(departureAt), monitoringEnabled, emailAlertsEnabled,
    })),
  listJourneys: () => http('GET', '/api/journeys').then((list) => list.map(adaptJourney)),
  getJourney: (jid) => http('GET', `/api/journeys/${id(jid)}`).then(adaptJourneyDetail),
  patchJourney: (jid, patch) => http('PATCH', `/api/journeys/${id(jid)}`, patch).then(adaptJourneyDetail),

  // ---- alerts (signed in) ----
  journeyAlerts: (jid) => http('GET', `/api/journeys/${id(jid)}/alerts`).then((list) => list.map((a) => adaptAlert(a))),
  // No global alerts endpoint on the backend: gather alerts per journey.
  // One failing journey does not hide the others; `partial` says some could not be loaded.
  async allAlerts() {
    const journeys = await api.listJourneys();
    const results = await Promise.allSettled(
      journeys.map((j) => http('GET', `/api/journeys/${id(j.journeyId)}/alerts`).then((list) => list.map((a) => adaptAlert(a, j)))),
    );
    const failed = results.filter((r) => r.status === 'rejected');
    if (failed.length && failed.length === results.length) throw failed[0].reason;
    const alerts = results.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
    alerts.partial = failed.length > 0;
    return alerts;
  },
  ackAlert: (aid) => http('PATCH', `/api/alerts/${id(aid)}`, { status: 'ACKNOWLEDGED' }).then((a) => adaptAlert(a)),

  // Mock only: scripted recheck that worsens one segment (labelled REPLAY in the UI).
  replayRecheck: USE_MOCK ? (jid) => http('POST', `/mock/journeys/${id(jid)}/replay-recheck`) : null,
};
