# BreatheWise AI — Academic Project Presentation Package

## Part 1: 20-Slide Presentation Structure

1. **Slide 1: Title Slide** — BreatheWise AI: Urban Air Quality Intelligence & Daily Planning Platform.
2. **Slide 2: Introduction** — Overview of BreatheWise AI as an intelligent web platform for urban pollution awareness and schedule optimization.
3. **Slide 3: Problem Statement** — Traditional AQI apps show static numbers without actionable mitigation or time-aware planning guidance for citizens.
4. **Slide 4: Motivation** — Rapid urbanization across Indian cities requires citizens to make informed decisions regarding daily commutes, outdoor activity, and exposure reduction.
5. **Slide 5: Project Objectives** — Provide verified air-quality intelligence, multi-city comparison, statistical trend forecasting, and AI-powered schedule adjustments ("Remix My Day").
6. **Slide 6: Existing System & Limitations** — Existing tools offer raw AQI indices or generic weather forecasts without correlating pollution levels to personal daily routines or commuting trade-offs.
7. **Slide 7: Proposed System** — An integrated platform combining verified Open-Meteo / Copernicus CAMS atmospheric model feeds, CPCB NAQI breakpoint calculators, Recharts visualization, and Gemini AI schedule optimization.
8. **Slide 8: System Architecture** — Full-stack React 19 SPA frontend communicating via Express Node.js backend proxy routes with external environmental and AI APIs.
9. **Slide 9: Technology Stack** — React 19, Vite, Tailwind CSS v4, Recharts, Express, TypeScript, `@google/genai` SDK (`gemini-4-hydrogen`), `jspdf`.
10. **Slide 10: Key Features** — Overview Dashboard, India Map Explorer, Multi-City Comparison, AI Daily Planner, Trend Intelligence, Smart Alerts, and PDF Reports.
11. **Slide 11: AQI Trend Intelligence** — Statistical forecasting baseline (6h/12h/24h) incorporating meteorological dispersion factors (wind, humidity, temperature, rainfall) and empirical MAD uncertainty bands.
12. **Slide 12: AI-Powered Daily Activity Planner** — "Remix My Day" engine evaluating user schedules and time constraints (fixed vs flexible) to recommend safer activity windows.
13. **Slide 13: Multi-City Comparison** — Side-by-side comparison of up to 4 Indian cities with 5 Recharts views and AI comparative insights.
14. **Slide 14: Smart Alerts & Notifications** — Custom threshold and trend rule evaluation engine with local storage persistence and deduplicated event keys.
15. **Slide 15: Data Sources & AI Integration** — Copernicus CAMS atmospheric model (CC BY 4.0), CPCB NAQI official breakpoint specifications, and secure server-side Gemini proxy routing.
16. **Slide 16: Screenshots & Demonstration** — Walkthrough of landing page, onboarding tour, dashboard, map, and PDF export.
17. **Slide 17: Advantages & Applications** — Educational decision support, exposure reduction for sensitive groups, and urban planning insights.
18. **Slide 18: Limitations** — Regional atmospheric model grid resolution (~11–40 km) rather than individual physical CPCB point monitors; offline fallback to simulated demo data.
19. **Slide 19: Future Scope** — Integration of real-time IoT wearable sensors, crowd-sourced local microclimate reporting, and multi-language expansion.
20. **Slide 20: Conclusion** — BreatheWise AI successfully transforms abstract air quality indices into actionable, time-aware daily decisions.

---

## Part 2: Technical Explanation

- **Frontend**: Developed with React 19 and TypeScript, styled using Tailwind CSS v4, and visualized using Recharts. Workspace modules are code-split using `React.lazy` and `Suspense` for high performance.
- **Backend**: Built on Express with TypeScript (`server.ts`), implementing strict security headers, same-origin/APP_URL CORS policy, sliding-window IP rate limiting (30 req/min) on Gemini routes, and safe JSON error handling without stack trace leaks.
- **Gemini API Integration**: Uses `@google/genai` SDK (`gemini-4-hydrogen`, `ThinkingLevel.LOW`) with structured JSON schemas and server-side secret protection (`process.env.GEMINI_API_KEY`).
- **AQI Data Processing**: Normalizes raw pollutant concentrations to CPCB NAQI standards and computes overall index values adhering to official data-sufficiency rules.
- **Trend Prediction Methodology**: Employs a damped linear trend combined with diurnal offset mapping, meteorological dispersion adjustments, and median absolute deviation (MAD) uncertainty bands.

---

## Part 3: 40 Technical Viva Questions & Answers

### Basic Project Questions (1–10)
1. **Q**: What is the primary goal of BreatheWise AI?
   **A**: To help citizens plan their day around air quality rather than just displaying static AQI numbers.
2. **Q**: What benchmark index does the application follow?
   **A**: The official Central Pollution Control Board (CPCB) National Air Quality Index (NAQI) standards.
3. **Q**: How are API keys secured in BreatheWise AI?
   **A**: Private keys like `GEMINI_API_KEY` are stored solely on the server (`process.env`) and accessed via backend proxy routes.
4. **Q**: Is user registration required to use the app?
   **A**: No registration is needed. User preferences and schedules are saved locally in the browser (`localStorage`).
5. **Q**: What data provider powers the live air quality feed?
   **A**: Authorized Open-Meteo / Copernicus CAMS atmospheric model feeds (CC BY 4.0).
6. **Q**: How does the app behave when offline or when upstream APIs fail?
   **A**: It automatically falls back to labeled simulated demonstration datasets and notifies the user.
7. **Q**: What is the name of the AI daily planning feature?
   **A**: "Remix My Day".
8. **Q**: Can users compare multiple cities simultaneously?
   **A**: Yes, the Multi-City Comparison module allows comparing up to 4 Indian cities side by side.
9. **Q**: What library is used for PDF generation?
   **A**: `jspdf` generates publication-ready multi-page A4 analytical reports directly on the client side.
10. **Q**: What framework and build tool are used?
    **A**: React 19 SPA built with Vite and Tailwind CSS v4.

### Frontend & Backend Questions (11–20)
11. **Q**: How is the Express backend structured?
    **A**: It runs alongside Vite middleware in development (`server.ts`) and serves static production bundles in production.
12. **Q**: How are heavy workspace components optimized?
    **A**: Using React `lazy()` code splitting wrapped in `Suspense` with custom fallback loaders.
13. **Q**: What CSS framework is used?
    **A**: Tailwind CSS v4 loaded via `@import "tailwindcss";`.
14. **Q**: How are CORS restrictions enforced on the backend?
    **A**: A custom middleware checks incoming `Origin` headers against the server host and configured `APP_URL`.
15. **Q**: How does rate limiting work on API routes?
    **A**: A sliding-window IP rate limiter restricts Gemini AI routes to 30 requests per minute per IP.
16. **Q**: How are unexpected server errors handled?
    **A**: Express error-handling middleware intercepts exceptions and returns sanitized JSON responses without leaking stack traces.
17. **Q**: What icon set is used throughout the UI?
    **A**: `lucide-react`.
18. **Q**: How is mobile responsiveness handled?
    **A**: Responsive Tailwind grid classes (`sm:`, `md:`, `lg:`) and collapsible mobile navigation menus.
19. **Q**: How are form inputs validated?
    **A**: Strict type checks, regex format verification (e.g., time slots `HH:MM`), and range bounds.
20. **Q**: What client state management approach is used?
    **A**: React `useState`, `useEffect`, and custom React hooks synced with `localStorage`.

### AI, Gemini & Prediction Questions (21–30)
21. **Q**: Which Gemini model is used for AI interactions?
    **A**: `gemini-4-hydrogen` accessed via the `@google/genai` TypeScript SDK.
22. **Q**: What thinking level is configured for Gemini API calls?
    **A**: `ThinkingLevel.LOW` for fast, structured JSON responses.
23. **Q**: How does the AI Daily Planner respect fixed schedules?
    **A**: The server-side prompt and validation rules prevent shifting activities marked with `timeConstraint: 'fixed'`.
24. **Q**: What statistical method underlies AQI trend predictions?
    **A**: Damped linear regression over recent hourly points combined with diurnal offset mapping.
25. **Q**: How is prediction uncertainty represented?
    **A**: Using an empirical Median Absolute Deviation (MAD) residual band that widens with the square root of the forecast horizon.
26. **Q**: Why are fake accuracy percentages avoided in predictions?
    **A**: To maintain scientific honesty, as statistical baselines cannot guarantee exact future pollutant levels.
27. **Q**: What meteorological factors adjust pollution forecasts?
    **A**: Wind speed dispersion, humidity retention, temperature inversions, and rainfall wet washout.
28. **Q**: How does the AI assistant utilize active context?
    **A**: It receives structured summaries of the active city, AQI, dominant pollutant, weather, and schedule.
29. **Q**: How are JSON responses from Gemini validated?
    **A**: Using structured response schemas (`responseSchema`) and `JSON.parse` safety try-catch blocks.
30. **Q**: What happens if the Gemini API key is missing?
    **A**: The backend returns a graceful `503 Service Unavailable` error prompting the user to configure the key.

### Database & API Questions (31–35)
31. **Q**: Does BreatheWise AI use a traditional relational database?
    **A**: No, it uses real-time REST API integration with Open-Meteo / Copernicus CAMS and local browser persistence.
32. **Q**: How is caching implemented for external API requests?
    **A**: An in-memory cache with a 10-minute TTL (`CACHE_TTL_MS`) prevents redundant upstream fetches.
33. **Q**: What protocol is used for client-server communication?
    **A**: HTTP/HTTPS REST JSON endpoints over Express.
34. **Q**: How are geographic coordinates passed to the weather service?
    **A**: Latitude and longitude numbers validated within finite bounds (`-90..90`, `-180..180`).
35. **Q**: What data format do REST responses adhere to?
    **A**: Strict JSON with consistent error payload formatting (`{ error: string }`).

### Security, Testing & Deployment Questions (36–40)
36. **Q**: How is frontend XSS prevented?
    **A**: React automatically escapes text rendering, avoiding dangerous raw HTML injection (`dangerouslySetInnerHTML`).
37. **Q**: What security headers are applied by Express?
    **A**: `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and strict Permissions-Policy.
38. **Q**: How was the application tested?
    **A**: Via automated TypeScript compilation (`tsc --noEmit`), Vite production builds, and integration script testing.
39. **Q**: What are the deployment requirements?
    **A**: Node.js runtime environment supporting Express and environment variable injection.
40. **Q**: What is the official version of the release?
    **A**: Version 1.0.0.

---

## Part 4: 5–7 Minute Demonstration Script

1. **Introduction (0:00–1:00)**: Start on the professional landing page. Explain the tagline *"Plan Your Day, Not Just Your AQI"* and the problem of static pollution numbers.
2. **Onboarding & Preferences (1:00–2:00)**: Click *"Quick Onboarding Tour"* to demonstrate preferred city selection, daily activity preference, and notification settings.
3. **Overview Dashboard & Data Modes (2:00–3:15)**: Explore the active city dashboard (e.g., Delhi). Switch between verified live CAMS model feed and simulated demo mode, highlighting provenance badges.
4. **India Map & Multi-City Comparison (3:15–4:15)**: Open the interactive Google Map, search a location, then navigate to Multi-City Comparison to review side-by-side Recharts views.
5. **AI Daily Planner ("Remix My Day") (4:15–5:30)**: Add a walking or college commute activity. Show how the AI suggests safer time slots or indoor alternatives while preserving fixed classes.
6. **Trend Intelligence & PDF Reports (5:30–6:30)**: Review the 24-hour statistical forecast with uncertainty bands. Export a publication-ready A4 PDF report.
7. **Conclusion (6:30–7:00)**: Summarize data transparency, security safeguards, and invite faculty Q&A.
