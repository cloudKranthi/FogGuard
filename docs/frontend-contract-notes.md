# Frontend contract notes (for backend)

The frontend on branch `ui` now calls the backend exactly as the controllers and DTOs on `main`
define them (checked 2026-12-20 against commit 5d367ed). Field mapping lives in
`frontend/src/api/adapt.js`. The items below are the remaining gaps.

## Needed or nice to have from the backend

| # | Item | Why | Frontend workaround today |
|---|------|-----|---------------------------|
| 1 | `GET /api/locations` (permitted in SecurityConfig, no controller) | Place-name suggestions in the planner | Falls back to New Delhi / Agra / Jaipur |
| 2 | `GET /api/alerts` for the signed-in user | Alerts page + nav badge | Calls `/api/journeys/{id}/alerts` for every journey (N+1 requests) |
| 3 | Unread alert count in `JourneyResponse` | Saved trips table | Same N+1 alert calls |
| 4 | Email subscription state (e.g. `PENDING_CONFIRMATION`/`CONFIRMED`) | SNS needs the user to confirm; UI can only say "On" | Shows "On · user email" |
| 5 | Worst segment per `DepartureOptionDto` | Comparison card used to show it | Row removed |
| 6 | CORS: `FRONTEND_ORIGIN` must match the deployed frontend URL | Browser blocks calls otherwise | Dev uses the Vite proxy, so no CORS needed locally |
| 7 | **Bug:** `summarize()` / `RiskAssessmentService.severity` rank UNKNOWN below LOWER, so a route with LOWER + UNKNOWN km gets `worstBand=LOWER` | Breaks "unknown is never low" | UI shows UNKNOWN when `worstBand=LOWER` and `unknownKm>0` (or coverage < 100% on saved trips) |
| 8 | `worstBand` on `DepartureOptionDto` | Backend should own the band per window | UI derives it from the km fields; uses backend value if added |
| 9 | Email alerts only work for the one configured SNS recipient; others get 400 on save | Users tick the box, then the save fails | Live mode shows a note under the checkbox; a capability flag on `/api/auth/me` would let the UI hide it |

## What the frontend assumes (please shout if wrong)

- JWT from `/api/auth/login|register` is sent as `Authorization: Bearer <token>`; 401 signs the user out. A network error or 5xx on `/api/auth/me` keeps the token and shows a retry.
- Passwords are limited to 72 UTF-8 bytes (BCrypt), checked in the register form.
- `departureAt` is sent as UTC ISO (`2026-12-21T00:30:00.000Z`).
- `source` / `destination` are free text; backend geocodes (ORS, India only). 400 "Location not found" shown as is.
- Errors follow `ErrorResponse`; `errors` map is shown as "<Field> <message>".
- `comparisonRankable=false` -> UI shows "Not ranked"; only `recommendedDepartureAt` gets the "Lowest exposure" tag.
- Segment km ranges are computed in the UI from `segmentIndex` order and `lengthKm`.
- `/health`: `ml != UP` shows "Provider-only mode"; `database != UP` shows a warning.
- `dataMode=MOCK` is labelled SIMULATED in the UI.
