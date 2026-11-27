import { ORDERED_AQI_TIERS, getAqiCategory } from '../data/demoAirQualityData';
import {
  AnalyticsMetricsSummary,
  AqiCategoryKey,
  DataProvenance,
  HourlyPoint,
  PollutionPredictionResult,
} from '../types/airQuality';

/**
 * Computes compatible, strictly validated summary analytics from valid hourly points.
 * Never calculates real-world historical statistics from simulated data without explicit provenance tagging.
 */
export function computeAnalyticsSummary(
  hourlyTrend: HourlyPoint[],
  provenance: DataProvenance,
  prediction?: PollutionPredictionResult | null
): AnalyticsMetricsSummary {
  const validPoints = Array.isArray(hourlyTrend)
    ? hourlyTrend.filter(
        (h) =>
          h &&
          typeof h.aqi === 'number' &&
          Number.isFinite(h.aqi) &&
          h.aqi > 0 &&
          h.aqi <= 500
      )
    : [];

  const totalCount = Array.isArray(hourlyTrend) ? hourlyTrend.length : 0;
  const missingCount = Math.max(0, totalCount - validPoints.length);

  if (validPoints.length === 0) {
    return {
      validHourlyCount: 0,
      missingHourlyCount: missingCount,
      averageAqi: null,
      highestAqi: null,
      lowestAqi: null,
      hourlySpread: null,
      categoryDistribution: [],
      predictionVsObservedDelta: null,
      dataCompatibilityNote:
        'No valid hourly AQI readings available for analytical aggregation.',
    };
  }

  const sum = validPoints.reduce((acc, p) => acc + p.aqi, 0);
  const averageAqi = Math.round(sum / validPoints.length);

  let highest = validPoints[0];
  let lowest = validPoints[0];
  const counts = new Map<AqiCategoryKey, number>();

  for (const pt of validPoints) {
    if (pt.aqi > highest.aqi) highest = pt;
    if (pt.aqi < lowest.aqi) lowest = pt;
    const cat = getAqiCategory(pt.aqi);
    counts.set(cat.key, (counts.get(cat.key) ?? 0) + 1);
  }

  const categoryDistribution = ORDERED_AQI_TIERS.map((tier) => {
    const count = counts.get(tier.key) ?? 0;
    return {
      key: tier.key,
      label: tier.shortLabel,
      count,
      percent: Math.round((count / validPoints.length) * 100),
      accentHex: tier.accentHex,
    };
  }).filter((item) => item.count > 0);

  const isCompatiblePrediction =
    Boolean(prediction?.canPredict) &&
    prediction?.dataSourceStatus === provenance.status &&
    typeof prediction.currentObservedAqi === 'number' &&
    typeof prediction.predictedNextAqi === 'number';

  const predictionVsObservedDelta =
    isCompatiblePrediction &&
    prediction &&
    prediction.predictedNextAqi !== null &&
    prediction.currentObservedAqi !== null
      ? prediction.predictedNextAqi - prediction.currentObservedAqi
      : null;

  const isVerified =
    provenance.status === 'live_verified' || provenance.status === 'historical_verified';

  const dataCompatibilityNote = isVerified
    ? `Computed across ${validPoints.length} verified hourly slot(s) from ${provenance.providerName} (${provenance.observedAtDisplay}).`
    : `Computed from ${validPoints.length} simulated demonstration hourly slot(s) — illustrative only, not real-world historical statistics.`;

  return {
    validHourlyCount: validPoints.length,
    missingHourlyCount: missingCount,
    averageAqi,
    highestAqi: { value: highest.aqi, label: highest.hourLabel },
    lowestAqi: { value: lowest.aqi, label: lowest.hourLabel },
    hourlySpread: highest.aqi - lowest.aqi,
    categoryDistribution,
    predictionVsObservedDelta,
    dataCompatibilityNote,
  };
}
