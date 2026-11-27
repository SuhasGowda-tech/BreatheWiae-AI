# Academic Project Report — BreatheWise AI

## Abstract
Urban air pollution across Indian cities poses severe public health challenges. Traditional air quality applications present static AQI numbers without offering actionable decision support. BreatheWise AI introduces an integrated air quality intelligence and daily planning platform that correlates atmospheric conditions with personal daily schedules, travel choices, and predictive trends.

## Methodology
1. **Data Ingestion & Normalization**: Integrates verified Copernicus CAMS atmospheric model outputs with official CPCB NAQI breakpoint formulas.
2. **Predictive Modeling**: Implements a damped linear trend + diurnal residual statistical baseline engine with empirical median absolute deviation (MAD) uncertainty bands.
3. **Decision Optimization**: Employs Google Gemini AI models to analyze daily schedules and suggest lower-exposure time slots and commuting alternatives.
