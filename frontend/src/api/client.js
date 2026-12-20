// Single entry point for all backend calls. Screens never call fetch directly.
// VITE_USE_MOCK=false switches every call to the Spring Boot API.

import { mockApi, ApiError, LOCATIONS } from './mock.js';

export const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false';
const BASE = import.meta.env.VITE_API_BASE || '';
const TIMEOUT_MS = 15000;

export { ApiError };

async function http(method, path, body) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
    });
  } catch (e) {
    if (e.name === 'AbortError') throw new ApiError(0, 'The server took too long to respond. Try again.');
    throw new ApiError(0, 'Cannot reach the FogGuard server. Check your connection and try again.');
  } finally {
    clearTimeout(timer);
  }
  const text = await res.text();
  const data = text ? safeJson(text) : null;
  if (!res.ok) {
    const msg = data?.message || data?.error || `Request failed (HTTP ${res.status}).`;
    throw new ApiError(res.status, msg);
  }
  return data;
}

function safeJson(t) {
  try { return JSON.parse(t); } catch { return { message: t }; }
}

const liveApi = {
  health: () => http('GET', '/health'),
  // Not in the contract yet: falls back to the demo corridor list if the endpoint is missing.
  locations: () => http('GET', '/api/locations').catch(() => LOCATIONS),
  assess: (input) => http('POST', '/api/journeys/assess', input),
  saveJourney: (input) => http('POST', '/api/journeys', input),
  listJourneys: () => http('GET', '/api/journeys'),
  getJourney: (id) => http('GET', `/api/journeys/${encodeURIComponent(id)}`),
  patchJourney: (id, patch) => http('PATCH', `/api/journeys/${encodeURIComponent(id)}`, patch),
  journeyAlerts: (id) => http('GET', `/api/journeys/${encodeURIComponent(id)}/alerts`),
  // No global alerts endpoint in the contract: gather alerts per journey.
  async allAlerts() {
    const journeys = await liveApi.listJourneys();
    const lists = await Promise.all(
      journeys.map((j) =>
        liveApi.journeyAlerts(j.journeyId).then((alerts) =>
          alerts.map((a) => ({ ...a, originName: j.originName, destinationName: j.destinationName })),
        ),
      ),
    );
    return lists.flat();
  },
  ackAlert: (id) => http('PATCH', `/api/alerts/${encodeURIComponent(id)}`, { status: 'ACKNOWLEDGED' }),
  replayRecheck: null, // mock only
};

export const api = USE_MOCK ? mockApi : liveApi;
