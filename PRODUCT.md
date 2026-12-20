# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
- **Primary (design priority): hackathon judges** (Winter Hacks / AWS Bharat Build, Dec 2026). They see the product through a demo video under 3 minutes and the live CloudFront URL. Their job is to judge whether the problem is real, whether the product works end to end and whether AWS is used well, all within a few minutes.
- **Product user (the story the demo tells):** a driver in North India leaving before dawn in December or January for a long highway trip, such as Delhi to Agra. They want to know where on the route and at what hour they will hit low visibility, and whether leaving 1 to 2 hours later would help.

## Product Purpose
FogGuard splits a road route into segments of about 10 km. For each segment it shows the forecast visibility at the time the driver will reach it, not at departure time. It also compares departure times at +1 h and +2 h and keeps watching saved trips.

Success means a judge understands the core idea ("same road, one hour later, less fog") within seconds and sees it working live on AWS.

## Positioning
Weather apps give one visibility number per city. FogGuard gives exposure per segment at the hour the driver reaches it, and ranks departure windows by that exposure. It is route-aware and time-aware, not a city forecast.

## Operating Context
- The app runs live at https://d3qxh5zpf1bb8p.cloudfront.net.
  - S3 + CloudFront serve the frontend.
  - EC2 runs Spring Boot, PostgreSQL and a FastAPI ML service.
  - SNS sends the alert emails.
  - Everything is one CloudFormation stack in ap-south-1.
- The demo is recorded from the planner, results, compare, saved trip and alerts screens, plus the AWS console.
- Mock or demo mode drives the REPLAY recheck.

## Capabilities and Constraints
- **Flows:** plan, assess, compare windows, save and monitor (recheck every 30 min), in-app and email alerts, and an ML second-opinion card.
- **Routes:** `/`, `/results`, `/login`, `/trips`, `/trips/:id`, `/alerts`.
- **Risk bands:** High is below 200 m, Moderate is 200 to 999 m, Lower is 1,000 m or more, and Unknown means no forecast.
- **Binding rules:**
  - FogGuard estimates exposure to weather, not the chance of an accident. It never claims a route is safe, and the disclaimer stays.
  - Every simulated input is visibly labelled (SIMULATED, REPLAY or the demo banner).
  - Unknown is never shown as low.
  - The forecast sets the band. The ML model only advises (ROC-AUC 0.959, recall 21.6% at threshold 0.5).
- **Technical:**
  - The backend is the source of truth for bands and ranking.
  - All API calls go through `frontend/src/api/client.js`.
  - Storage is in UTC, and the UI shows IST.

## Brand Commitments
- The name is FogGuard, with a shield logo.
- The voice is plain, factual and calm. No alarmism and no made-up statistics.

## Evidence on Hand
- Data: NOAA ISD Delhi 2022 to 2024. The model card is `ml/MODEL_CARD.md`.
- Hook and script: `C:\Users\tmanc\Desktop\FogGuard\docs\chatgpt-outputs.md`.
- There are no real users, testimonials or accident figures. Do not invent any. A MoRTH figure may be used only with its source shown on screen.

## Product Principles
1. Show where and when, not just whether.
2. Be honest about uncertainty. Unknown stays visible, and the ML only advises.
3. Make every simulation obvious.
4. Make the core idea readable in a few seconds, because judges watch briefly.

## Accessibility & Inclusion
WCAG 2.2 AA. Band colour is never the only signal, so labels or patterns always go with it.
