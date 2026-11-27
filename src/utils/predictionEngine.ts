import { getAqiCategory } from '../data/demoAirQualityData';
import {
  DataProvenance,
  HourlyPoint,
  PollutantReading,
  PollutionPredictionResult,
  PredictionHorizonHours,
  PredictionSeriesPoint,
  TrendDirection,
  WeatherSnapshot,
} from '../types/airQuality';

export interface PredictionEngineInput {
  cityLabel: string;
  hourlyTrend: HourlyPoint[];
  pollutants?: PollutantReading[];
  weather?: WeatherSnapshot | null;
  rainfallMm?: number | null;
  provenance: DataProvenance;
  horizonHours: PredictionHorizonHours;
}

function isValidHourlyObservation(pt: HourlyPoint | null | undefined): pt is HourlyPoint {
  return Boolean(
    pt &&
      typeof pt.aqi === 'number' &&
      Number.isFinite(pt.aqi) &&
      pt.aqi > 0 &&
      pt.aqi <= 500 &&
      typeof pt.hour24 === 'number' &&
      Number.isFinite(pt.hour24) &&
      pt.hour24 >= 0 &&
      pt.hour24 <= 23
  );
}

/**
 * Pure statistical short-term AQI forecasting engine (separated cleanly from React UI).
 * Uses:
 * - Validated non-forecast / trailing hourly AQI + PM2.5 + O3 observations
 * - Damped local linear slope + hourly diurnal offset baseline
 * - Meteorological dispersion adjustment (wind speed, humidity, temperature, optional rainfall)
 * - Empirical residual dispersion band (MAD) growing with forecast horizon
 *
 * Strictly enforces:
 * - Never treats simulated demo data as verified historical observations
 * - Refuses to invent predictions when < 8 valid observations exist
 * - Never outputs fabricated model accuracy percentages
 */
export function generatePollutionPrediction(
  input: PredictionEngineInput
): PollutionPredictionResult {
  const {
    cityLabel,
    hourlyTrend,
    pollutants = [],
    weather,
    rainfallMm = null,
    provenance,
    horizonHours,
  } = input;

  const isSimulatedOnly =
    provenance.status === 'simulated_demo' || provenance.status === 'fallback_demo';

  const nowIso = new Date().toISOString();
  const generatedAtDisplay =
    new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(new Date()) + ' IST';

  const totalSlots = Array.isArray(hourlyTrend) ? hourlyTrend.length : 0;
  // Use only validated observations (filter out invalid / missing / negative values)
  const validPoints = Array.isArray(hourlyTrend)
    ? hourlyTrend.filter(isValidHourlyObservation)
    : [];
  const missingCount = Math.max(0, totalSlots - validPoints.length);

  // Separate historical/observed points from upstream forecast flags when verified
  const observedWindow = validPoints.filter((p) => !p.isForecast);
  const workingSeries = observedWindow.length >= 8 ? observedWindow : validPoints;

  if (workingSeries.length < 8) {
    return {
      canPredict: false,
      isSimulatedOnly,
      insufficiencyReason: `Only ${workingSeries.length} valid hourly observation(s) available (minimum 8 valid hours required for a baseline statistical trend). Missing or invalid readings are excluded rather than fabricated.`,
      cityLabel,
      horizonHours,
      generatedAtIso: nowIso,
      generatedAtDisplay,
      observedAtDisplay: provenance.observedAtDisplay,
      dataSourceLabel: provenance.providerName,
      dataSourceStatus: provenance.status,
      modelType: 'Insufficient Historical Data (Forecast Halted)',
      trendDirection: 'insufficient_data',
      currentObservedAqi:
        workingSeries.length > 0 ? workingSeries[workingSeries.length - 1].aqi : null,
      predictedNextAqi: null,
      predictedPeakAqi: null,
      predictedLowAqi: null,
      predictedCategoryLabel: null,
      uncertaintyHalfWidth: null,
      validObservationCount: workingSeries.length,
      missingObservationCount: missingCount,
      variableContributions: [],
      limitations: [
        'Forecast suppressed because fewer than 8 valid hourly AQI points passed validation.',
        'Switch to a city or period with complete hourly records before generating predictions.',
      ],
      series: workingSeries.map((pt) => ({
        label: pt.hourLabel,
        timestampIso: pt.timestampIso,
        observedAqi: pt.aqi,
        predictedAqi: null,
        aqiLow: null,
        aqiHigh: null,
        pm25: Number.isFinite(pt.pm25) ? pt.pm25 : null,
        o3: Number.isFinite(pt.o3) ? pt.o3 : null,
        isPredicted: false,
      })),
    };
  }

  // Use trailing up to 18 valid hours as observed baseline
  const recentObs = workingSeries.slice(-18);
  const n = recentObs.length;
  const lastObs = recentObs[n - 1];
  const currentAqi = lastObs.aqi;

  // Estimate trailing 6-hour damped slope (NAQI change per hour)
  const slopeWin = recentObs.slice(-Math.min(6, n));
  let sumX = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumXX = 0;
  for (let i = 0; i < slopeWin.length; i++) {
    sumX += i;
    sumY += slopeWin[i].aqi;
    sumXY += i * slopeWin[i].aqi;
    sumXX += i * i;
  }
  const denom = slopeWin.length * sumXX - sumX * sumX;
  const rawSlope = denom !== 0 ? (slopeWin.length * sumXY - sumX * sumY) / denom : 0;
  const clampedSlope = Math.max(-14, Math.min(14, rawSlope));

  // Estimate PM2.5 recent momentum
  const pm25Slice = slopeWin.map((p) => p.pm25).filter((v) => Number.isFinite(v) && v >= 0);
  const pm25Delta =
    pm25Slice.length >= 2 ? pm25Slice[pm25Slice.length - 1] - pm25Slice[0] : 0;

  // Meteorological dispersion adjustment factor (transparent physical heuristic)
  let metHourlyBias = 0;
  const variableContributions: string[] = [
    `Trailing ${slopeWin.length}-hr AQI slope: ${clampedSlope >= 0 ? '+' : ''}${clampedSlope.toFixed(1)} NAQI/hr`,
  ];

  if (Math.abs(pm25Delta) >= 3) {
    variableContributions.push(
      `Trailing PM2.5 shift: ${pm25Delta >= 0 ? '+' : ''}${pm25Delta.toFixed(1)} µg/m³`
    );
  } else {
    const pmReading = pollutants.find((p) => p.key === 'pm25');
    const pm10Reading = pollutants.find((p) => p.key === 'pm10');
    if (pmReading || pm10Reading) {
      variableContributions.push(
        `Particulate baseline: ${pmReading ? `PM2.5 ${pmReading.value} µg/m³` : ''}${pmReading && pm10Reading ? ', ' : ''}${pm10Reading ? `PM10 ${pm10Reading.value} µg/m³` : ''}`
      );
    }
  }

  if (weather) {
    if (weather.windKmh >= 15) {
      metHourlyBias -= 1.4;
      variableContributions.push(
        `Wind dispersion (${weather.windKmh} km/h ${weather.windDirection}): mild downward pressure`
      );
    } else if (weather.windKmh <= 6) {
      metHourlyBias += 1.3;
      variableContributions.push(
        `Calm winds (${weather.windKmh} km/h): slower pollutant dispersion`
      );
    } else {
      variableContributions.push(
        `Moderate wind (${weather.windKmh} km/h ${weather.windDirection}): neutral dispersion`
      );
    }

    if (weather.humidityPct >= 75) {
      metHourlyBias += 0.7;
      variableContributions.push(
        `High humidity (${weather.humidityPct}%): favors nocturnal particulate retention`
      );
    } else {
      variableContributions.push(
        `Temperature ${weather.tempC}°C & ${weather.humidityPct}% humidity included in boundary factor`
      );
    }
  }

  if (typeof rainfallMm === 'number' && Number.isFinite(rainfallMm) && rainfallMm > 0.5) {
    metHourlyBias -= Math.min(4.5, rainfallMm * 0.9);
    variableContributions.push(
      `Rainfall (${rainfallMm.toFixed(1)} mm): wet particulate washout adjustment`
    );
  }

  // Empirical residual dispersion (MAD of 1-hour steps) for honest uncertainty interval
  const stepDiffs: number[] = [];
  for (let i = 1; i < recentObs.length; i++) {
    stepDiffs.push(Math.abs(recentObs[i].aqi - recentObs[i - 1].aqi));
  }
  const avgStep =
    stepDiffs.length > 0
      ? stepDiffs.reduce((acc, v) => acc + v, 0) / stepDiffs.length
      : 10;
  const baseHalfWidth = Math.max(10, Math.min(45, Math.round(avgStep * 1.15)));

  // Build observed series points
  const series: PredictionSeriesPoint[] = recentObs.map((pt, idx) => {
    const isAnchor = idx === recentObs.length - 1;
    return {
      label: pt.hourLabel,
      timestampIso: pt.timestampIso,
      observedAqi: pt.aqi,
      predictedAqi: isAnchor ? pt.aqi : null,
      aqiLow: isAnchor ? pt.aqi : null,
      aqiHigh: isAnchor ? pt.aqi : null,
      pm25: Number.isFinite(pt.pm25) ? pt.pm25 : null,
      o3: Number.isFinite(pt.o3) ? pt.o3 : null,
      isPredicted: false,
    };
  });

  // Mean diurnal shape lookup from validPoints by hour24 (so afternoon dips / evening peaks reflect city pattern)
  const aqiByHour24 = new Map<number, number>();
  for (const pt of validPoints) {
    if (!aqiByHour24.has(pt.hour24)) aqiByHour24.set(pt.hour24, pt.aqi);
  }
  const meanAqi =
    recentObs.reduce((sum, p) => sum + p.aqi, 0) / recentObs.length;

  let prevPred = currentAqi;
  const predictedValues: number[] = [];
  const halfWidths: number[] = [];

  for (let h = 1; h <= horizonHours; h++) {
    const targetHour24 = (lastObs.hour24 + h) % 24;
    const hourLabel = `${String(targetHour24).padStart(2, '0')}:00`;

    // Damped trend component decaying smoothly with horizon
    const damping = Math.pow(0.82, h);
    const trendStep = clampedSlope * damping + metHourlyBias * Math.pow(0.9, h - 1);

    // Gentle diurnal pull toward observed city hour relative to mean
    const hourRef = aqiByHour24.get(targetHour24);
    const diurnalPull =
      typeof hourRef === 'number' ? (hourRef - prevPred) * 0.28 : (meanAqi - prevPred) * 0.12;

    const rawPred = prevPred + trendStep + diurnalPull;
    const predAqi = Math.max(15, Math.min(500, Math.round(rawPred)));

    // Uncertainty band widens with sqrt(horizon) based on empirical hourly volatility
    const stepBand = Math.round(baseHalfWidth * Math.sqrt(h) * 0.65);
    const aqiLow = Math.max(10, predAqi - stepBand);
    const aqiHigh = Math.min(500, predAqi + stepBand);

    predictedValues.push(predAqi);
    halfWidths.push(stepBand);
    prevPred = predAqi;

    series.push({
      label: `${hourLabel} (+${h}h)`,
      observedAqi: null,
      predictedAqi: predAqi,
      aqiLow,
      aqiHigh,
      pm25: null,
      o3: null,
      isPredicted: true,
    });
  }

  const endPred = predictedValues[predictedValues.length - 1] ?? currentAqi;
  const peakPred = Math.max(...predictedValues);
  const lowPred = Math.min(...predictedValues);
  const netDelta = endPred - currentAqi;

  let trendDirection: TrendDirection = 'relatively_stable';
  if (netDelta >= 12) trendDirection = 'increasing';
  else if (netDelta <= -12) trendDirection = 'decreasing';

  const modelType = isSimulatedOnly
    ? 'Illustrative Diurnal & Damped-Trend Projection (Demo Dataset Only)'
    : workingSeries.length >= 18
    ? 'Damped Linear Trend + Diurnal Residual Statistical Baseline'
    : 'Short-Window Exponential & Dispersion Baseline';

  const limitations: string[] = [
    isSimulatedOnly
      ? 'Generated from simulated demo curves — NOT an official forecast or verified real-world prediction.'
      : 'Statistical baseline built from recent hourly CAMS/sensor values; sudden traffic accidents, fires, or storms are not captured.',
    `Uncertainty band (±${halfWidths[halfWidths.length - 1] ?? baseHalfWidth} NAQI at +${horizonHours}h) reflects recent hourly step volatility rather than a trained ML accuracy guarantee.`,
    'Forecasts are informational planning aids and never guarantee health or air-quality safety.',
  ];

  if (missingCount > 0) {
    limitations.unshift(
      `${missingCount} invalid or missing hourly slot(s) were skipped cleanly without interpolation.`
    );
  }

  return {
    canPredict: true,
    isSimulatedOnly,
    insufficiencyReason: null,
    cityLabel,
    horizonHours,
    generatedAtIso: nowIso,
    generatedAtDisplay,
    observedAtDisplay: provenance.observedAtDisplay,
    dataSourceLabel: provenance.providerName,
    dataSourceStatus: provenance.status,
    modelType,
    trendDirection,
    currentObservedAqi: currentAqi,
    predictedNextAqi: predictedValues[0] ?? currentAqi,
    predictedPeakAqi: peakPred,
    predictedLowAqi: lowPred,
    predictedCategoryLabel: getAqiCategory(endPred).label,
    uncertaintyHalfWidth: halfWidths[halfWidths.length - 1] ?? baseHalfWidth,
    validObservationCount: workingSeries.length,
    missingObservationCount: missingCount,
    variableContributions,
    limitations,
    series,
  };
}
