# FogGuard frontend

React + Vite + Leaflet. Four screens: Journey planner, Risk results, Saved trips, Alert history.

## Run

```
cd frontend
npm install
npm run dev        # http://localhost:5173, mock backend in the browser
```

Against the real backend (Spring Boot on :8080):

```
# PowerShell
$env:VITE_USE_MOCK="false"; npm run dev
```

`/api` and `/health` are proxied to `BACKEND_URL` (default `http://localhost:8080`).
Production: `npm run build` -> `dist/`, served behind the same reverse proxy as `/api`.

## Layout

- `src/api/client.js`: the only place that calls the backend. Mock vs live switch.
- `src/api/mock.js`: simulated backend following `docs/api-contract.md`. Data in localStorage.
- `src/pages/`: Planner, Results, Trips, TripDetail, Alerts.
- `src/components/`: RouteMap (Leaflet), AssessmentView (summary, segments, comparison), ui (chips, legend, states).
- `src/lib/`: band colours/labels (`risk.js`), IST formatting (`time.js`).

## Demo script (mock)

1. Plan -> "Demo: Delhi -> Agra, tomorrow 06:00". High exposure around km 60-120.
2. Compare windows: +2 h ranks lowest exposure. Click "View this window".
3. Save and monitor -> trip page -> "Run recheck (REPLAY)" -> one alert. Run again -> duplicate suppressed.
4. Alerts -> Inspect section (highlights the segment) -> Acknowledge.
5. Jaipur -> New Delhi 05:00: one Unknown segment, coverage 95.8%, comparison "Not ranked".

All simulated inputs are labelled (yellow banner, "SIMULATED" source, "REPLAY" badge).
