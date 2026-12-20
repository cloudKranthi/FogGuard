# FogGuard

**Route-aware fog exposure for winter drives in North India.**

Live: https://d3qxh5zpf1bb8p.cloudfront.net · [Watch the demo on YouTube](https://youtu.be/vUqgPyTgHpo)

## The problem

Every December and January, dense fog covers the Indo-Gangetic plain. Visibility on highways such as Delhi to Agra can drop below 50 m before sunrise. Weather apps give one number for a city, but a driver passes through dozens of towns over 3 to 4 hours, and the fog is different at each point and at each hour.

FogGuard is for one person and one moment: someone leaving before dawn to drive home for the holidays who wants to know **where on the route** and **at what time** they will hit low visibility, and whether leaving an hour later would help.

## What it does

1. **Plan a trip.** Enter where you start, where you are going and when you leave.
2. **See the route split into segments.** Each segment is about 10 km and gets the forecast visibility **at the time you will be there**, not at departure time. The segments are shown on a map and in a table.
3. **Read the risk bands.** The bands are:
   - **High exposure:** visibility below 200 m.
   - **Moderate:** 200 m to below 1,000 m.
   - **Lower:** 1,000 m or more.
   - **Unknown:** no forecast available. FogGuard never shows unknown as low.
4. **Compare departure times.** The same route is checked at +1 h and +2 h, and the app ranks the windows by forecast exposure. It says so plainly when every window is the same.
5. **Save and monitor.** Saved trips are re-checked every 30 minutes. If the forecast for your route gets worse, you get an alert in the app and an email through Amazon SNS.
6. **ML second opinion.** A model trained on 3 years of Delhi airport observations estimates the chance that visibility falls below 200 m. When it is worried about a section the forecast calls "Lower", that row tells you to watch it. The forecast still decides the band.

## How it is built

```
Browser (React SPA)
   │  HTTPS
   ▼
Amazon CloudFront ──► Amazon S3            (static frontend, private bucket via OAC)
   │  /api/*, /health
   ▼
Amazon EC2  ── Spring Boot API :8080 ── PostgreSQL
                  │
                  ├─► OpenRouteService     (geocoding + route geometry)
                  ├─► Open-Meteo           (hourly visibility forecast at each segment's ETA)
                  ├─► FastAPI ML service   (127.0.0.1:8000, not public)
                  └─► Amazon SNS           (alert email when a saved trip gets worse)
```

| Part | Stack | Folder |
|---|---|---|
| Frontend | React 19, Vite, React Router, react-leaflet | `frontend/` |
| Backend | Java, Spring Boot, Spring Security (JWT), JPA, PostgreSQL, AWS SDK | `backend/` |
| ML | Python, FastAPI, scikit-learn random forest | `ml/` |
| Infrastructure | AWS CloudFormation (one stack) | `infra/` |

The data, training and test results are in the model card (`ml/MODEL_CARD.md`). On 2024 data the model scores ROC-AUC 0.959 but recall only 21.6% at threshold 0.5, so it stays a second opinion and never sets the band.

## Where AWS fits

Everything runs in one CloudFormation stack (`infra/fogguard-stack.yaml`, region ap-south-1, Mumbai).

| Service | What it does in FogGuard |
|---|---|
| **Amazon S3** | Hosts the built React app. The bucket is private and CloudFront reads it through Origin Access Control |
| **Amazon CloudFront** | Serves the app over HTTPS and sends `/api/*` and `/health` to EC2. A CloudFront Function handles SPA routes |
| **Amazon EC2** | Runs the Spring Boot API, PostgreSQL and the ML service. At boot it builds from this repo's `main` branch. Port 8080 accepts traffic only from CloudFront's origin-facing IP ranges, and no SSH port is open |
| **Amazon SNS** | Sends the alert email when monitoring finds a worse forecast on a saved trip |
| **AWS IAM** | The instance role can only publish to the alerts topic and register with Systems Manager |
| **AWS Systems Manager** | Manages the instance (no SSH) and supplies the latest Amazon Linux AMI ID to the stack |

## Run it locally

```bash
# Frontend with mock data (no backend needed)
cd frontend && npm install && npm run dev        # http://localhost:5173

# Frontend against a real backend on :8080
VITE_USE_MOCK=false npm run dev

# Backend (needs PostgreSQL, see backend/README.md)
cd backend && ./mvnw spring-boot:run

# ML service (see ml/README.md)
cd ml && pip install -r requirements.txt && uvicorn app.main:app --port 8000
```

Mock mode labels every simulated input on screen (SIMULATED / REPLAY / demo banner).

## Team

- Pranav Teja Manchikatla: frontend and demo
- Belide Shiva Kranthi: backend and AWS
- Adhvik Badam: ML

## AI tools used

- **Claude Code (Anthropic):** frontend implementation and bug fixing, the CloudFormation template and AWS deployment, and QA testing of the live site.
- **OpenAI Codex:** the ML service (`ml/`): data preparation, model training and evaluation, and the FastAPI service.
- **GitHub Copilot and ChatGPT:** backend design help and debugging. The backend code was written by the team.

All code was written during the hackathon. The first commit is 18 Dec 2026.

## Credits and licences

| What | Used for | Licence / terms |
|---|---|---|
| [Open-Meteo](https://open-meteo.com/) | Hourly visibility and weather forecasts | CC BY 4.0, weather data by Open-Meteo.com |
| [openrouteservice](https://openrouteservice.org/) by HeiGIT | Geocoding and driving routes | openrouteservice terms. © openrouteservice.org by HeiGIT, map data © OpenStreetMap contributors |
| [OpenStreetMap](https://www.openstreetmap.org/copyright) | Map tiles | ODbL, © OpenStreetMap contributors |
| [NOAA NCEI Integrated Surface Database](https://www.ncei.noaa.gov/products/land-based-station/integrated-surface-database) | ML training data (Delhi station 421810-99999, 2022 to 2024) | US government data, no copyright restrictions |
| React, React Router, Leaflet, react-leaflet, Vite | Frontend | MIT / BSD-2-Clause |
| Spring Boot, Spring Security | Backend | Apache 2.0 |
| FastAPI, scikit-learn, pandas, NumPy | ML service | MIT / BSD-3-Clause |

FogGuard is a planning aid, not a safety system. Follow local advisories and drive to the conditions you see.

## Licence

MIT, see [LICENSE](LICENSE).
