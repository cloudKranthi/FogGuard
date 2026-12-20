# Frontend contract notes (for Shiva)

The mock in `frontend/src/api/mock.js` follows the blueprint contract. Fields the UI uses that the
blueprint does not define yet, to agree in `docs/api-contract.md`:

| Need | Proposed | Fallback in UI today |
|---|---|---|
| Supported locations list | `GET /api/locations` -> `[{id, name, lat, lon}]` | Hard-coded DEL/AGR/JAI |
| All alerts for operator | `GET /api/alerts` | Calls `/api/journeys/{id}/alerts` per journey |
| Names on assess/journey | `originName`, `destinationName` | none, add please |
| Segment position | `startKm` on Segment | shows 0 |
| Ranking allowed | `comparisonRanked` bool + `rank` per option (null if not ranked) | ranks only if every option has `rank` |
| Worst segment per option | `worstSegmentId`, `worstVisibilityM`, `worstBand`, `offsetMin` | shows "–" |
| Email opt-in | `alertEmail` on `POST /api/journeys`; `emailSubscription`: `PENDING_CONFIRMATION`/`CONFIRMED`/null | |
| Journey list item | `journeyId, originName, destinationName, departureAt, status, monitoringEnabled, lastCheckedAt, summary, openAlerts` | |
| Journey status enum | `PLANNED`, `CANCELLED`, `COMPLETED` | |
| PATCH journey body | `{monitoringEnabled: bool}` or `{status: "CANCELLED"}` | |
| PATCH alert body | `{status: "ACKNOWLEDGED"}`; Alert.status `NEW`/`ACKNOWLEDGED` | |
| Replay flag | Alert `replay: true` when from deterministic replay | badge hidden |
| Health | `{status, version, weather, inference: "UP"/"UNAVAILABLE"}` | "Provider-only" banner when inference != UP |
| Stale flag | optional `stale` on assessment | UI marks stale if retrievedAt > 60 min old |
| Errors | JSON `{message}` with 4xx/5xx | shown as-is |

Times: UI sends `departureAt` as ISO 8601 with `+05:30`. Any offset is fine back; UI converts to IST.
