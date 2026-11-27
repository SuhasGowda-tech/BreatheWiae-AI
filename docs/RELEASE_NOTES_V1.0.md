# BreatheWise AI — Version 1.0.0 Release Notes & Stabilization Report

## Release Overview
- **Version**: 1.0.0 (Challenge & Portfolio Edition)
- **Status**: Stable Release Freeze
- **Build Status**: Passing (`npm run build` completed successfully with zero bundling errors)
- **Lint Status**: Passing (`tsc --noEmit` completed successfully with zero TypeScript errors)

---

## 1. Verified Working Features
- **Landing Page & Onboarding**: Professional hero, 3-step how-it-works, FAQs, and smart user onboarding with `localStorage` persistence.
- **AQI Monitoring Dashboard**: CPCB NAQI calculation engine, pollutant breakdown, and meteorological snapshots.
- **Interactive India Map**: Google Maps Platform integration with custom pin selection and coordinate lookup.
- **AQI Trend Intelligence**: Statistical baseline forecasting (6h/12h/24h) with MAD uncertainty intervals.
- **AI Daily Planner**: "Remix My Day" schedule evaluation respecting fixed commitments and generating alternative recommendations.
- **Multi-City Comparison**: Side-by-side comparative analysis across 2–4 cities with Recharts charts.
- **Pollution Trade-off Simulator**: Decision simulator for commuting and activity choices.
- **PDF Reports & Analytics Center**: Multi-page A4 PDF analytical report export (`jspdf`).
- **Smart Alerts Center**: Custom rule CRUD with deduplicated event keys.
- **Gemini AI Assistant**: Context-aware conversational assistant (`gemini-4-hydrogen`).
- **User Preferences Center**: Full personalization for city, language, AQI format, units, and notifications.

---

## 2. Bugs Fixed & Stabilizations
- Resolved TypeScript prop mismatches in `SimulatorTopBar`.
- Implemented code splitting (`React.lazy` + `Suspense`) to optimize large Recharts and PDF chunk bundles.
- Added robust backend error middleware to sanitize exceptions and prevent stack trace leaks.
- Enforced strict origin CORS and sliding window IP rate limiting on AI proxy routes.

---

## 3. Outstanding Issues & Limitations
- Upstream Copernicus CAMS atmospheric model outputs provide regional grid data (~11–40 km grid resolution) rather than physical CPCB ground station point monitors unless OpenAQ API keys are configured.
- Client preferences and alert rules reside in local browser storage (`localStorage`) rather than a remote multi-device user database.

---

## 4. External API Requirements
- `GEMINI_API_KEY`: Required on the server for AI planner, assistant, and trend explanations.
- `VITE_GOOGLE_MAPS_API_KEY`: Required in the browser for live interactive Google Maps and Places search.

---

## 5. Deployment & Installation Instructions
1. Clone repository.
2. Install dependencies: `npm install`
3. Configure environment variables in `.env`:
   ```bash
   GEMINI_API_KEY="your-gemini-api-key"
   VITE_GOOGLE_MAPS_API_KEY="your-google-maps-api-key"
   APP_URL="https://your-domain.run.app"
   ```
4. Build for production: `npm run build`
5. Start production server: `npm start` (runs `node server.ts`)
