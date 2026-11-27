# Viva Q&A Bank — BreatheWise AI (45+ Questions)

### Q1: How does BreatheWise AI calculate AQI?
**A**: It follows official Central Pollution Control Board (CPCB) NAQI breakpoint standards for PM2.5, PM10, NO2, SO2, CO, and O3, requiring data sufficiency rules (at least 3 pollutants including particulate matter).

### Q2: How do you handle live vs. simulated data?
**A**: A strict provenance model separates verified Open-Meteo / Copernicus CAMS model outputs from demo fallback curves. Simulated data is never claimed to be real-time monitoring station telemetry.

### Q3: How is the AI Planner implemented?
**A**: User schedules and hourly AQI data are sent to the backend `/api/plan-day` route, where Gemini (`gemini-4-hydrogen`) evaluates time constraints (fixed vs flexible) and generates structured alternative recommendations.

### Q4: How are API keys secured?
**A**: Private secrets (`GEMINI_API_KEY`) are kept on the server (`process.env`) and accessed exclusively through backend proxy routes.
