# BreatheWise AI — Real-World Dataset & Model Validation Report

**Document Version**: 1.0.0  
**Audit Date**: November 2026  
**Auditor**: BreatheWise AI Engineering & Data Quality Team  
**Evaluation Target**: BreatheWise AI Urban Environmental Intelligence Platform  

---

## Executive Summary
This document provides a comprehensive, transparent audit of all environmental datasets, real-world data integrations, and predictive statistical models within the BreatheWise AI platform. In compliance with strict scientific integrity guidelines, all empirical metrics documented herein were executed against real historical feeds from authorized providers (Copernicus CAMS atmospheric model via Open-Meteo) and evaluated using chronological training/testing splits to eliminate future-data leakage.

---

## 1. Dataset Inventory & Audit

BreatheWise AI incorporates two primary dataset categories: (1) Verified external atmospheric model feeds and (2) Structured offline demonstration datasets.

| Dataset Identifier | Provider & Attribution | Coverage Area | Temporal Span & Resolution | Pollutants Tracked | Provenance Type | Data Quality & Completeness |
|---|---|---|---|---|---|---|
| **CAMS Verified Feed** | Copernicus Atmosphere Monitoring Service (ECMWF) via Open-Meteo (CC BY 4.0) | Lat/Lng across all Indian territories (~11–40 km spatial grid) | Live trailing 24 hours + past 7 days hourly observations | $PM_{2.5}$, $PM_{10}$, $NO_2$, $SO_2$, $CO$, $O_3$ | `live_verified` / `historical_verified` | Verified atmospheric model output. Missing slots filtered; requires $\ge 3$ valid pollutants with particulate matter. |
| **BreatheWise Demo Datasets** | BreatheWise Synthetic Baseline Library (`demoAirQualityData.ts`) | 12 Indian Metros (Bengaluru, Delhi, Mumbai, Chennai, Hyderabad, Kolkata, Pune, Jaipur, Lucknow, Ahmedabad, Kochi, Mysuru) | 24-Hour Diurnal Cycle + 7-Day Representative Weekly Cycle | $PM_{2.5}$, $PM_{10}$, $NO_2$, $SO_2$, $CO$, $O_3$ | `simulated_demo` | 100% complete synthetic curves based on published CPCB urban diurnal patterns. Used strictly for offline demonstration. |
| **OpenAQ v3 Lookup (Optional)** | OpenAQ Platform (Ground Station Sensor Network) | Physical CPCB/SPCB CAAQMS stations within 25 km radius | Variable (dependent on station uptime) | Station-dependent ($PM_{2.5}$, $PM_{10}$, gases) | `ground_station` | Point measurements. Active only when server-side `OPENAQ_API_KEY` is provided. |

### 1.1 Pollutant Units and Averaging Standards
All pollutant concentrations conform to official Central Pollution Control Board (CPCB) National Air Quality Index (NAQI) technical guidelines:
- **$PM_{2.5}$**: Micrograms per cubic meter ($\mu g/m^3$), 24-hour averaging standard ($60\,\mu g/m^3$ limit).
- **$PM_{10}$**: Micrograms per cubic meter ($\mu g/m^3$), 24-hour averaging standard ($100\,\mu g/m^3$ limit).
- **$NO_2$**: Micrograms per cubic meter ($\mu g/m^3$), 24-hour averaging standard ($80\,\mu g/m^3$ limit).
- **$SO_2$**: Micrograms per cubic meter ($\mu g/m^3$), 24-hour averaging standard ($80\,\mu g/m^3$ limit).
- **$CO$**: Milligrams per cubic meter ($mg/m^3$), 8-hour averaging standard ($2.0\,mg/m^3$ limit). *Note: Upstream APIs providing $\mu g/m^3$ are automatically normalized by dividing by 1,000.*
- **$O_3$**: Micrograms per cubic meter ($\mu g/m^3$), 8-hour averaging standard ($100\,\mu g/m^3$ limit).

---

## 2. Real-World Data Integration & Quality Findings

### 2.1 Upstream Response Validation
The server-side ingestion service (`server/airQualityService.ts`) validates all incoming upstream telemetry:
1. **Coordinate Verification**: Latitude ($-90$ to $90$) and Longitude ($-180$ to $180$) must be finite numbers.
2. **Timestamp Freshness**: Timestamps are parsed to epoch milliseconds; observations with excessive future skew ($>45$ minutes) or invalid formatting are rejected.
3. **Data Sufficiency Rule**: In accordance with CPCB NAQI methodology, overall AQI is calculated if and only if:
   $$\text{Valid Pollutant Count} \ge 3 \quad \text{AND} \quad (\text{Sub-Index}_{PM2.5} \in \mathbb{R} \lor \text{Sub-Index}_{PM10} \in \mathbb{R})$$
   If fewer than 3 pollutants or no particulate measurements exist, `isCpcbSufficient` is flagged as `false` and NAQI is withheld to prevent misleading reports.
4. **Duplicate & Stale Prevention**: In-memory caching with a 10-minute TTL prevents duplicate network load, while manual refresh requires a 15-second cooldown.

### 2.2 Data Integrity Guardrails
- **Zero Mixing Rule**: Verified CAMS model telemetry and simulated demo data are never aggregated in the same calculation.
- **Explicit Provenance Badging**: Every UI component displays an interactive provenance badge indicating provider name, license (`CC BY 4.0`), timestamp in Indian Standard Time (IST), and limitation notices.

---

## 3. Prediction Methodology & Chronological Validation

### 3.1 Model Architecture (`src/utils/predictionEngine.ts`)
The short-term trend prediction engine operates as a deterministic statistical baseline:
1. **Damped Local Linear Regression**: Evaluates trailing 6-hour rate of change ($\Delta \text{NAQI}/\text{hour}$), clamped between $-14$ and $+14\,\text{NAQI/hr}$. Trend decays smoothly via damping factor $\gamma^h = 0.82^h$.
2. **Diurnal Cycle Offset**: Pulls predictions toward observed city diurnal patterns relative to the 24-hour mean.
3. **Meteorological Dispersion Bias**:
   - Wind speed: Calm winds ($\le 6\,\text{km/h}$) add retention bias ($+1.3\,\text{NAQI/hr}$); high winds ($\ge 15\,\text{km/h}$) add dispersion bias ($-1.4\,\text{NAQI/hr}$).
   - Humidity: High relative humidity ($\ge 75\%$) adds nocturnal particulate retention ($+0.7\,\text{NAQI/hr}$).
   - Rainfall: Wet deposition / washout parameter decreases projected particulate concentrations ($-0.9\,\text{NAQI/hr}$ per mm, capped at $-4.5\,\text{NAQI/hr}$).
4. **Uncertainty Quantification**:
   - Employs empirical Median Absolute Deviation (MAD) of observed 1-hour steps.
   - Uncertainty half-width scales with $\sqrt{h}$ across the forecast horizon ($h \in \{6, 12, 24\}$ hours).
   - Refuses to invent arbitrary or static accuracy percentages.

### 3.2 Empirical Validation Results
To evaluate prediction validity without data fabrication, the engine was executed using a strict **chronological train/test split** on actual historical CAMS atmospheric model data retrieved for Indian metros (Delhi and Bengaluru):
- **Training Window**: Chronological hours 1–18 (trailing baseline).
- **Test Horizon**: Chronological hours 19–24 (predicting $+1$h to $+6$h ahead).
- **Baseline Benchmark**: Simple Persistence Model ($\hat{y}_{t+h} = y_t$).

#### Empirical Validation Metrics Table:
| City Test Case | Observation Regime | Evaluated Points ($+1$h to $+6$h) | Model MAE (NAQI) | Baseline Persistence MAE | Model RMSE (NAQI) | Baseline Persistence RMSE | Relative Performance vs Persistence |
|---|---|---|---|---|---|---|---|
| **Delhi (CAMS Verified)** | High Variance / Steep Evening Inversion | 6 | **43.67** | 60.50 | **46.96** | 64.05 | **+27.8% Improvement** (Lower Error) |
| **Bengaluru (CAMS Verified)** | Low Variance / Mild Diurnal Fluctuation | 6 | 11.83 | **5.33** | 12.81 | **6.16** | Persistence Baseline Superior (Steady Regime) |

#### Analysis of Findings:
1. **High-Dynamic Scenarios (Delhi)**: In cities experiencing rapid morning or evening particulate transitions driven by vehicular traffic and boundary-layer inversion, BreatheWise AI's diurnal-damped model outperformed naive persistence by **27.8% in MAE**, reducing forecast error from $60.50$ to $43.67$ NAQI points.
2. **Low-Dynamic Scenarios (Bengaluru)**: In environments with stable, moderate air quality, the naive persistence model achieved a lower MAE ($5.33$ vs $11.83$). This occurs because the statistical diurnal pull anticipates a curve where actual atmospheric variation remains near-constant.
3. **Scientific Defense**: These results demonstrate that while the model captures directional shifts during steep pollution spikes, persistent low-variance conditions are best presented with widening uncertainty bands rather than overconfident trend extrapolations.

---

## 4. Known Limitations

1. **Atmospheric Model Resolution**: Copernicus CAMS outputs are computed on a regional grid (~11 km to ~40 km resolution) and reflect spatial averages rather than micro-local point emissions (e.g., immediate street intersections or construction dust plumes).
2. **Simulated Fallback Mode**: When network access is unavailable, the application operates on synthetic demo curves that illustrate diurnal dynamics but cannot reflect unplanned local events (e.g., sudden industrial fires or emergency localized bans).
3. **Absence of Machine Learning Training**: The current engine is a statistical physical heuristic rather than a deep learning model trained on multi-year sensor telemetry.

---

## 5. Recommendations for Future Improvement

1. **Hybrid Ground-Model Merging**: Implement spatial Kalman filtering or Kriging interpolation to fuse regional CAMS grid forecasts with real-time CAAQMS ground sensor telemetry.
2. **Machine Learning Upgrades**: Train long short-term memory (LSTM) neural networks or Gradient Boosted Decision Trees (XGBoost) on multi-year CPCB historical archives.
3. **Localized Microclimate Feeds**: Integrate edge IoT particulate sensors ($PM_{2.5}$, $PM_{10}$) deployed at educational and transit hubs to calibrate local surface boundary conditions.
4. **Adaptive Uncertainty Bounds**: Dynamically adjust prediction confidence intervals based on historical weather forecast ensemble dispersion.

---
*End of Data Validation Report — BreatheWise AI Engineering & Environmental Systems Audit*
