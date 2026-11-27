import { POLLUTANT_METADATA, getAqiCategory } from '../data/demoAirQualityData';
import {
  AlertRulePreference,
  AlertSeverity,
  DataProvenance,
  HourlyPoint,
  PollutantReading,
  PollutionPredictionResult,
  SmartAlertItem,
} from '../types/airQuality';

export interface AlertEvaluationInput {
  cityId: string;
  cityName: string;
  currentAqi: number | null;
  previousAqi?: number | null;
  pollutants: PollutantReading[];
  hourlyTrend: HourlyPoint[];
  provenance: DataProvenance;
  prediction?: PollutionPredictionResult | null;
  rules: AlertRulePreference[];
  existingAlerts: SmartAlertItem[];
}

function severityForAqi(aqi: number): AlertSeverity {
  if (aqi >= 301) return 'critical';
  if (aqi >= 201) return 'high';
  if (aqi >= 101) return 'warning';
  return 'info';
}

/**
 * Deterministic Smart AQI Alert Evaluation Engine.
 * - Never triggers live alerts from simulated demo data (marks demo checks as isSimulatedPreview=true).
 * - Deduplicates repeated notifications for the same event via stable eventKey.
 * - Clearly distinguishes observed alerts from prediction-based alerts.
 */
export function evaluateSmartAlerts(input: AlertEvaluationInput): SmartAlertItem[] {
  const {
    cityId,
    cityName,
    currentAqi,
    previousAqi = null,
    pollutants,
    hourlyTrend,
    provenance,
    prediction,
    rules,
    existingAlerts,
  } = input;

  const isVerified =
    provenance.status === 'live_verified' || provenance.status === 'historical_verified';
  const isSimulatedPreview = !isVerified;

  if (currentAqi === null || !Number.isFinite(currentAqi) || currentAqi <= 0) {
    return [];
  }

  const activeRules = rules.filter(
    (r) => r.enabled && (r.cityId === cityId || r.cityId === 'all')
  );
  if (activeRules.length === 0) return [];

  const existingKeys = new Set(existingAlerts.map((a) => a.eventKey));
  const nowIso = new Date().toISOString();
  const hourBucket = nowIso.slice(0, 13); // YYYY-MM-DDTHH deduplication window
  const created: SmartAlertItem[] = [];

  const currentCat = getAqiCategory(currentAqi);

  for (const rule of activeRules) {
    const pushAlert = (candidate: Omit<SmartAlertItem, 'id' | 'read' | 'dismissed' | 'createdAtIso'>) => {
      if (existingKeys.has(candidate.eventKey)) return;
      if (rule.frequency === 'critical_only' && candidate.severity !== 'critical' && candidate.severity !== 'high') {
        return;
      }
      existingKeys.add(candidate.eventKey);
      created.push({
        ...candidate,
        id: `alert-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        createdAtIso: nowIso,
        read: false,
        dismissed: false,
        aiExplanation: null,
      });
    };

    // 1. Observed AQI Threshold Crossing
    if (rule.categories.threshold && currentAqi >= rule.aqiThreshold) {
      const sev = severityForAqi(currentAqi);
      pushAlert({
        eventKey: `${cityId}|${rule.id}|threshold|${rule.aqiThreshold}|${currentCat.key}|${hourBucket}`,
        ruleId: rule.id,
        cityId,
        cityName,
        kind: 'threshold_crossing',
        severity: sev,
        sourceBasis: 'observed',
        isSimulatedPreview,
        title: `${cityName}: NAQI ${currentAqi} exceeds ${rule.aqiThreshold} threshold`,
        message: `${currentCat.label} air quality (${currentAqi} NAQI) crossed your configured alert threshold of ${rule.aqiThreshold}.`,
        triggerMetricLabel: `NAQI ${currentAqi} ≥ ${rule.aqiThreshold}`,
        dataSource: provenance.providerName,
        timestampDisplay: provenance.observedAtDisplay,
      });
    }

    // 2. Observed AQI Category Change
    if (
      rule.categories.categoryChange &&
      typeof previousAqi === 'number' &&
      Number.isFinite(previousAqi) &&
      previousAqi > 0
    ) {
      const prevCat = getAqiCategory(previousAqi);
      if (prevCat.key !== currentCat.key) {
        const worsened = currentAqi > previousAqi;
        pushAlert({
          eventKey: `${cityId}|${rule.id}|cat_change|${prevCat.key}->${currentCat.key}|${hourBucket}`,
          ruleId: rule.id,
          cityId,
          cityName,
          kind: 'category_change',
          severity: worsened ? severityForAqi(currentAqi) : 'info',
          sourceBasis: 'observed',
          isSimulatedPreview,
          title: `${cityName}: Category shifted ${prevCat.shortLabel} → ${currentCat.shortLabel}`,
          message: `CPCB NAQI moved from ${previousAqi} (${prevCat.shortLabel}) to ${currentAqi} (${currentCat.shortLabel}).`,
          triggerMetricLabel: `${prevCat.shortLabel} → ${currentCat.shortLabel}`,
          dataSource: provenance.providerName,
          timestampDisplay: provenance.observedAtDisplay,
        });
      }
    }

    // 3. Significant Trailing Hourly Trend (>= 35 NAQI jump or drop in 4h)
    if (rule.categories.trend && Array.isArray(hourlyTrend) && hourlyTrend.length >= 4) {
      const validObserved = hourlyTrend.filter(
        (h) => !h.isForecast && typeof h.aqi === 'number' && Number.isFinite(h.aqi) && h.aqi > 0
      );
      if (validObserved.length >= 4) {
        const latest = validObserved[validObserved.length - 1];
        const prior = validObserved[Math.max(0, validObserved.length - 4)];
        const delta = latest.aqi - prior.aqi;
        if (Math.abs(delta) >= 35) {
          pushAlert({
            eventKey: `${cityId}|${rule.id}|trend|${delta > 0 ? 'spike' : 'drop'}|${hourBucket}`,
            ruleId: rule.id,
            cityId,
            cityName,
            kind: 'significant_trend',
            severity: delta > 0 ? 'high' : 'info',
            sourceBasis: 'observed',
            isSimulatedPreview,
            title: `${cityName}: ${delta > 0 ? 'Rapid NAQI rise' : 'Notable NAQI improvement'} (${delta > 0 ? `+${delta}` : delta})`,
            message: `Hourly NAQI shifted from ${prior.aqi} (${prior.hourLabel}) to ${latest.aqi} (${latest.hourLabel}).`,
            triggerMetricLabel: `${delta > 0 ? '+' : ''}${delta} NAQI over recent hours`,
            dataSource: provenance.providerName,
            timestampDisplay: provenance.observedAtDisplay,
          });
        }
      }
    }

    // 4. Configured Pollutant Threshold Event
    if (rule.categories.pollutant) {
      const target = pollutants.find((p) => p.key === rule.pollutantKey);
      if (target && Number.isFinite(target.value) && target.value >= rule.pollutantThreshold) {
        const meta = POLLUTANT_METADATA[rule.pollutantKey];
        pushAlert({
          eventKey: `${cityId}|${rule.id}|pollutant|${rule.pollutantKey}|${Math.floor(target.value / 10)}|${hourBucket}`,
          ruleId: rule.id,
          cityId,
          cityName,
          kind: 'pollutant_threshold',
          severity: target.subIndexAqi >= 201 ? 'high' : 'warning',
          sourceBasis: 'observed',
          isSimulatedPreview,
          title: `${cityName}: ${meta.symbol} at ${target.value} ${target.unit}`,
          message: `${meta.name} (${target.value} ${target.unit}) exceeded your ${rule.pollutantThreshold} ${target.unit} alert reference.`,
          triggerMetricLabel: `${meta.symbol} ${target.value} ≥ ${rule.pollutantThreshold} ${target.unit}`,
          dataSource: provenance.providerName,
          timestampDisplay: provenance.observedAtDisplay,
        });
      }
    }

    // 5. Verified Prediction Trend Alert (never generated from demo-only predictions!)
    if (
      rule.categories.prediction &&
      isVerified &&
      prediction &&
      prediction.canPredict &&
      !prediction.isSimulatedOnly &&
      prediction.predictedPeakAqi !== null
    ) {
      const peak = prediction.predictedPeakAqi;
      const peakCat = getAqiCategory(peak);
      if (peak >= rule.aqiThreshold || (peak - currentAqi >= 30 && peakCat.key !== currentCat.key)) {
        pushAlert({
          eventKey: `${cityId}|${rule.id}|prediction|${prediction.horizonHours}h|${peakCat.key}|${hourBucket}`,
          ruleId: rule.id,
          cityId,
          cityName,
          kind: 'prediction_change',
          severity: severityForAqi(peak),
          sourceBasis: 'predicted',
          isSimulatedPreview: false,
          title: `${cityName} (${prediction.horizonHours}h Forecast): Projected peak NAQI ${peak}`,
          message: `Statistical baseline forecasts NAQI reaching ${peak} (${peakCat.label}) within ${prediction.horizonHours} hours (${prediction.modelType}).`,
          triggerMetricLabel: `Predicted Peak ${peak} NAQI (+${prediction.horizonHours}h)`,
          dataSource: `${prediction.dataSourceLabel} + Statistical Baseline`,
          timestampDisplay: prediction.generatedAtDisplay,
        });
      }
    }
  }

  return created;
}
