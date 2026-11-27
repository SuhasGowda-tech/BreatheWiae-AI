# BreatheWise AI: An Integrated Urban Air Quality Intelligence and Activity Planning Framework

---

## Abstract
Urban air pollution across rapidly growing metropolitan regions presents significant public health challenges. Conventional air quality monitoring systems typically display static Air Quality Index (AQI) numbers or meteorological forecasts without correlating atmospheric pollutant concentrations to personal daily schedules or commuting routines. This research introduces **BreatheWise AI**, an integrated web-based intelligence and activity planning framework designed for Indian urban contexts. The system correlates verified Copernicus CAMS atmospheric model outputs and official Central Pollution Control Board (CPCB) NAQI breakpoint standards with user-defined daily activities. Key technical innovations include an AI-powered daily activity planner ("Remix My Day"), a statistical AQI trend prediction engine incorporating meteorological dispersion and empirical Median Absolute Deviation (MAD) uncertainty bands, a multi-city comparison module, and a pollution trade-off simulator. Implemented as a responsive React 19 single-page application supported by an Express Node.js backend and Google Gemini AI models, BreatheWise AI bridges the gap between raw environmental data and actionable, time-aware daily decision support.

---

## 1. Research Overview
### 1.1 The Problem of Urban Air Pollution
High concentrations of particulate matter ($PM_{2.5}$, $PM_{10}$), nitrogen dioxide ($NO_2$), sulfur dioxide ($SO_2$), carbon monoxide ($CO$), and ground-level ozone ($O_3$) frequently exceed safe thresholds in urban environments, particularly during winter temperature inversions and peak traffic hours. 

### 1.2 Limitations of Conventional AQI Applications
Standard air quality applications present instantaneous index values or color-coded severity badges. However, they lack:
- Correlation with personal schedules (e.g., college classes, office commutes, outdoor sports).
- Actionable temporal guidance (when to reschedule activities rather than simply telling citizens to stay indoors).
- Transparent differentiation between verified sensor feeds and simulated fallback demonstrations.

### 1.3 Why Daily Activity Planning is Useful
Citizens cannot indefinitely suspend daily responsibilities during high-pollution episodes. Time-aware activity planning enables individuals to optimize their daily timing, select enclosed transit over open two-wheelers, and minimize cumulative exposure without sacrificing productivity.

### 1.4 BreatheWise AI Approach
BreatheWise AI correlates hourly pollutant variations with user itineraries. By evaluating schedule constraints (fixed versus flexible timing) against hourly CPCB NAQI patterns, the platform generates practical, non-disruptive alternative schedules and exposure trade-off comparisons.

---

## 2. Technical Innovation
- **AQI Trend Intelligence**: A statistical baseline forecasting engine using damped linear regression and diurnal offset mapping, augmented with meteorological dispersion factors and MAD uncertainty intervals.
- **AI-Assisted Daily Activity Planning**: Context-aware scheduling engine ("Remix My Day") leveraging Google Gemini AI to analyze user timelines and suggest exposure-reducing adjustments.
- **Multi-City Air-Quality Comparison**: Side-by-side comparative analysis of up to 4 Indian cities across 5 Recharts views and AI comparative insights.
- **Explainable Trade-Off Summaries**: Transparent comparisons of commuting choices considering travel time, exposure, and convenience.
- **Strict Data Transparency**: Explicit separation of live verified atmospheric model feeds, historical observations, and simulated demo datasets.

---

## 3. System Methodology
- **Data Collection & Processing**: Server-side integration with Open-Meteo / Copernicus CAMS atmospheric models, normalized to CPCB NAQI standard units and official breakpoint formulas.
- **AQI Categorization**: Official CPCB bands (Good 0–50, Satisfactory 51–100, Moderate 101–200, Poor 201–300, Very Poor 301–400, Severe 401–500).
- **Trend Analysis & Prediction**: Trailing hourly observation window (minimum 8 valid points) analyzed for linear momentum, diurnal pull, and weather bias.
- **Gemini Recommendation Workflow**: Structured JSON communication with `gemini-4-hydrogen` via `@google/genai` SDK using strict system instructions and response schemas.
- **Architecture & API Communication**: React 19 SPA frontend with `React.lazy` code splitting, communicating with an Express Node.js backend providing security headers, CORS protection, and sliding-window IP rate limiting.

---

## 4. Evaluation Methodology
- **Functional Correctness**: Verified via automated TypeScript compilation (`tsc --noEmit`), Vite production builds (`npm run build`), and integration script tests.
- **Recommendation Consistency**: Validated rule enforcement preventing automatic rescheduling of fixed commitments (`timeConstraint: 'fixed'`).
- **API Reliability**: In-memory caching (10-minute TTL) and graceful fallback to simulated demo data upon upstream failure.
- **Response Time & UX**: Optimized chunk splitting and responsive Tailwind layouts across mobile, tablet, and desktop viewports.

---

## 5. Research Limitations
- **Data Resolution**: Upstream Copernicus CAMS atmospheric model outputs represent regional grid estimates (~11–40 km resolution) rather than physical CPCB ground station point monitors unless OpenAQ API keys are configured.
- **Demo Fallback Dependencies**: Offline usage relies on simulated demonstration patterns rather than real-time telemetry.
- **Heuristic Exposure Scoring**: Exposure comparisons represent relative educational guidance rather than clinically validated inhaled dose measurements.

---

## 6. Future Research Scope
- **Historical Pollution Analysis**: Long-term time-series analysis of seasonal meteorological inversions and crop residue burning episodes.
- **Validated Machine Learning Forecasting**: Transitioning from statistical baselines to trained recurrent neural networks (LSTM/Transformer) for air quality prediction.
- **IoT Sensor Integration**: Direct integration with low-cost particulate matter sensors (`PM2.5`/`PM10`) deployed across local neighborhoods.
- **Regional Language Localization**: Expanding accessibility across major Indian regional languages (Hindi, Kannada, Tamil, Marathi, Bengali).

---

## 7. References
1. Central Pollution Control Board (CPCB), *National Air Quality Index Guidelines*, Ministry of Environment, Forest and Climate Change, Government of India.
2. Copernicus Atmosphere Monitoring Service (CAMS), *Atmospheric Composition Data Documentation*, European Centre for Medium-Range Weather Forecasts (ECMWF).
3. Open-Meteo, *Air Quality API & Weather Forecast Documentation*, Open-Meteo Open Source Weather Data.
4. Google Developers, *Gemini API TypeScript SDK Documentation*, Google Gen AI SDK Guides.
