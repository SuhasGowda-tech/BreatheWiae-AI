# BreatheWise AI — Urban Air Quality Intelligence & Daily Planning Platform

> *"Plan Your Day, Not Just Your AQI."*

BreatheWise AI is an India-focused, AI-powered air quality intelligence and daily activity planning platform built for Indian urban conditions. It empowers citizens to understand CPCB NAQI patterns, explore multi-city comparisons, evaluate commuting and activity trade-offs, and make informed daily decisions without relying on generic dashboards.

---

## Key Features

1. **Interactive India AQI Map**: Real Google Maps integration covering all of India with custom pin selection, coordinate inspection, and live Open-Meteo / Copernicus CAMS atmospheric model overlays.
2. **Multi-City Comparison Engine**: Compare 2 to 4 Indian cities side-by-side (Bengaluru, Delhi, Mumbai, Chennai, Hyderabad, Kolkata, Pune, Jaipur, Lucknow, Ahmedabad, Kochi, Mysuru) with 5 interactive Recharts views and Gemini AI comparative insights.
3. **AI Daily Planner ("Remix My Day")**: Input daily activities, priorities, and fixed/flexible timing constraints. BreatheWise AI evaluates hourly AQI patterns and generates optimized schedule alternatives.
4. **Pollution Trade-off Simulator**: Compare commuting choices (leaving later, transit mode, mask use) under varying air-quality conditions with clear relative exposure trade-offs.
5. **AQI Trend Intelligence**: Statistical baseline forecasting (6h/12h/24h) with empirical MAD uncertainty bands and meteorological dispersion factors (wind, humidity, temperature, rainfall washout).
6. **PDF Reports & Analytics Center**: Export professional multi-page A4 PDF analytical reports with custom section configurations and Recharts visualizations.
7. **Smart Alerts & Notification Engine**: Configure custom threshold and trend alert rules with local storage persistence and deduplicated event keys.
8. **Professional Landing Page & Onboarding**: Engaging intro hero, city quick-select, guided walkthrough tour, and user personalization center ("My Preferences").
9. **Gemini AI Assistant**: Context-aware conversational assistant (`gemini-4-hydrogen`) providing grounded answers on air pollution, PM2.5, health precautions, and commuting.

---

## Technology Stack

- **Frontend**: React 19, Vite, Tailwind CSS v4, Recharts 3, Lucide Icons, `@vis.gl/react-google-maps`, `jspdf`.
- **Backend**: Node.js, Express, `@google/genai` TypeScript SDK (`gemini-4-hydrogen`), dotenv.
- **Data Architecture**: Verified Copernicus CAMS atmospheric model integration (CC BY 4.0) + CPCB NAQI official breakpoint calculation engine + fallback demonstration datasets.

---

## Local Development

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables in `.env`:
   ```bash
   cp .env.example .env
   ```
3. Start the development server (runs Express backend + Vite middleware on port 3000):
   ```bash
   npm run dev
   ```

---

## Production Build

```bash
npm run build
npm start
```

---

## Documentation & Validation Reports

Comprehensive academic and engineering documentation is available in the `docs/` directory:

- [**Dataset Audit & Model Validation Report**](docs/DATA_VALIDATION_REPORT.md): Complete data inventory, CPCB NAQI standard validation, and empirical chronological prediction validation (MAE, RMSE, baseline comparisons for Delhi & Bengaluru).
- [**Research-Oriented Technical Report**](docs/RESEARCH_TECHNICAL_REPORT.md): Academic overview, problem statement, technical innovation summary, and future research roadmap.
- [**Academic Presentation & Viva Package**](docs/ACADEMIC_PRESENTATION_PACKAGE.md): 20-slide presentation deck outline, 5–7 min demo script, and 40 technical viva Q&As.
- [**System Architecture Documentation**](docs/ARCHITECTURE.md): Full-stack dataflow diagram and architectural design principles.
- [**API Documentation**](docs/API.md): Detailed parameter and payload specs for all Express and Gemini REST routes.
- [**Production Deployment Guide**](docs/DEPLOYMENT.md): Containerization, environment variables, and hosting guidance.
- [**Security Audit & Safeguards**](walkthrough.md): Threat model safeguards, CORS, rate limiting, and PoC verification.
- [**Version 1.0.0 Release Notes**](docs/RELEASE_NOTES_V1.0.md): Feature freeze confirmation and verified capabilities inventory.
