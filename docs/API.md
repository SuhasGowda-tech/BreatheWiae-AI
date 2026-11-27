# API Documentation — BreatheWise AI

Base URL: `http://localhost:3000` (or production host URL).

---

## Endpoints

### 1. Health & Configuration
- **`GET /api/health`**
  - **Description**: Returns server status, Gemini configuration flag, Google Maps configuration flag, and live feed provider details.
  - **Response (`200 OK`)**:
    ```json
    {
      "ok": true,
      "assistantConfigured": true,
      "mapsConfigured": true,
      "liveFeedProvider": "Open-Meteo / Copernicus CAMS Atmospheric Model (CC BY 4.0)",
      "checkedAt": "2026-11-27T19:00:00.000Z"
    }
    ```

### 2. Verified Air Quality Data
- **`GET /api/air-quality`**
  - **Query Parameters**: `lat` (number), `lng` (number), `city` (string), `mode` (`live` | `historical`), `refresh` (boolean).
  - **Description**: Fetches verified atmospheric model data from Open-Meteo / CAMS and computes CPCB NAQI.

### 3. Google Maps Configuration
- **`GET /api/maps-config`**
  - **Description**: Returns whether Google Maps API key is configured on the server.

### 4. AI Daily Planner & Remix My Day
- **`POST /api/plan-day`** / **`POST /api/remix-schedule`**
  - **Description**: Evaluates user schedule against hourly AQI patterns and returns schedule adjustment recommendations.

### 5. Trade-off Simulator Explainer
- **`POST /api/explain-tradeoff`**
  - **Description**: Explains commuting trade-offs using Gemini AI grounded in active city context.

### 6. Conversational Assistant
- **`POST /api/assistant/chat`**
  - **Description**: Conversational AI assistant (`gemini-4-hydrogen`) answering air quality questions.

### 7. Multi-City Comparison Insights
- **`POST /api/compare-insights`**
  - **Description**: Generates comparative analysis across 2–4 city snapshots.

### 8. Trend Prediction Explanation
- **`POST /api/prediction-explain`**
  - **Description**: Explains statistical AQI trend forecasts and contributing variables.

### 9. Smart Alert Explanation
- **`POST /api/alert-explain`**
  - **Description**: Explains triggered AQI threshold or trend alerts.
