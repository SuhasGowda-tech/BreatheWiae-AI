import { AqiCategoryMeta, PollutantKey } from '../types/airQuality';

export interface CpcbBreakpoint {
  bpLow: number;
  bpHigh: number;
  aqiLow: number;
  aqiHigh: number;
}

export interface CpcbPollutantSpec {
  key: PollutantKey;
  symbol: string;
  name: string;
  unit: string;
  averagingPeriod: string;
  cpcbStandard24hOr8h: number;
  whoGuideline: number;
  breakpoints: CpcbBreakpoint[];
}

/**
 * Official Indian National Air Quality Index (CPCB NAQI) Breakpoint Tables
 * Reference: Central Pollution Control Board (CPCB) NAQI Technical Guidelines
 * - PM2.5, PM10, NO2, SO2: 24-hour average (µg/m³)
 * - O3: 8-hour average (µg/m³)
 * - CO: 8-hour average (mg/m³)
 */
export const CPCB_POLLUTANT_SPECS: Record<PollutantKey, CpcbPollutantSpec> = {
  pm25: {
    key: 'pm25',
    symbol: 'PM2.5',
    name: 'Fine Particulate Matter',
    unit: 'µg/m³',
    averagingPeriod: '24-hr avg',
    cpcbStandard24hOr8h: 60,
    whoGuideline: 15,
    breakpoints: [
      { bpLow: 0, bpHigh: 30, aqiLow: 0, aqiHigh: 50 },
      { bpLow: 30, bpHigh: 60, aqiLow: 51, aqiHigh: 100 },
      { bpLow: 60, bpHigh: 90, aqiLow: 101, aqiHigh: 200 },
      { bpLow: 90, bpHigh: 120, aqiLow: 201, aqiHigh: 300 },
      { bpLow: 120, bpHigh: 250, aqiLow: 301, aqiHigh: 400 },
      { bpLow: 250, bpHigh: 380, aqiLow: 401, aqiHigh: 500 },
    ],
  },
  pm10: {
    key: 'pm10',
    symbol: 'PM10',
    name: 'Coarse Particulate Matter',
    unit: 'µg/m³',
    averagingPeriod: '24-hr avg',
    cpcbStandard24hOr8h: 100,
    whoGuideline: 45,
    breakpoints: [
      { bpLow: 0, bpHigh: 50, aqiLow: 0, aqiHigh: 50 },
      { bpLow: 50, bpHigh: 100, aqiLow: 51, aqiHigh: 100 },
      { bpLow: 100, bpHigh: 250, aqiLow: 101, aqiHigh: 200 },
      { bpLow: 250, bpHigh: 350, aqiLow: 201, aqiHigh: 300 },
      { bpLow: 350, bpHigh: 430, aqiLow: 301, aqiHigh: 400 },
      { bpLow: 430, bpHigh: 550, aqiLow: 401, aqiHigh: 500 },
    ],
  },
  no2: {
    key: 'no2',
    symbol: 'NO₂',
    name: 'Nitrogen Dioxide',
    unit: 'µg/m³',
    averagingPeriod: '24-hr avg',
    cpcbStandard24hOr8h: 80,
    whoGuideline: 25,
    breakpoints: [
      { bpLow: 0, bpHigh: 40, aqiLow: 0, aqiHigh: 50 },
      { bpLow: 40, bpHigh: 80, aqiLow: 51, aqiHigh: 100 },
      { bpLow: 80, bpHigh: 180, aqiLow: 101, aqiHigh: 200 },
      { bpLow: 180, bpHigh: 280, aqiLow: 201, aqiHigh: 300 },
      { bpLow: 280, bpHigh: 400, aqiLow: 301, aqiHigh: 400 },
      { bpLow: 400, bpHigh: 520, aqiLow: 401, aqiHigh: 500 },
    ],
  },
  o3: {
    key: 'o3',
    symbol: 'O₃',
    name: 'Ground-Level Ozone',
    unit: 'µg/m³',
    averagingPeriod: '8-hr avg',
    cpcbStandard24hOr8h: 100,
    whoGuideline: 100,
    breakpoints: [
      { bpLow: 0, bpHigh: 50, aqiLow: 0, aqiHigh: 50 },
      { bpLow: 50, bpHigh: 100, aqiLow: 51, aqiHigh: 100 },
      { bpLow: 100, bpHigh: 168, aqiLow: 101, aqiHigh: 200 },
      { bpLow: 168, bpHigh: 208, aqiLow: 201, aqiHigh: 300 },
      { bpLow: 208, bpHigh: 748, aqiLow: 301, aqiHigh: 400 },
      { bpLow: 748, bpHigh: 1000, aqiLow: 401, aqiHigh: 500 },
    ],
  },
  co: {
    key: 'co',
    symbol: 'CO',
    name: 'Carbon Monoxide',
    unit: 'mg/m³',
    averagingPeriod: '8-hr avg',
    cpcbStandard24hOr8h: 2.0,
    whoGuideline: 4.0,
    breakpoints: [
      { bpLow: 0, bpHigh: 1.0, aqiLow: 0, aqiHigh: 50 },
      { bpLow: 1.0, bpHigh: 2.0, aqiLow: 51, aqiHigh: 100 },
      { bpLow: 2.0, bpHigh: 10.0, aqiLow: 101, aqiHigh: 200 },
      { bpLow: 10.0, bpHigh: 17.0, aqiLow: 201, aqiHigh: 300 },
      { bpLow: 17.0, bpHigh: 34.0, aqiLow: 301, aqiHigh: 400 },
      { bpLow: 34.0, bpHigh: 50.0, aqiLow: 401, aqiHigh: 500 },
    ],
  },
  so2: {
    key: 'so2',
    symbol: 'SO₂',
    name: 'Sulfur Dioxide',
    unit: 'µg/m³',
    averagingPeriod: '24-hr avg',
    cpcbStandard24hOr8h: 80,
    whoGuideline: 40,
    breakpoints: [
      { bpLow: 0, bpHigh: 40, aqiLow: 0, aqiHigh: 50 },
      { bpLow: 40, bpHigh: 80, aqiLow: 51, aqiHigh: 100 },
      { bpLow: 80, bpHigh: 380, aqiLow: 101, aqiHigh: 200 },
      { bpLow: 380, bpHigh: 800, aqiLow: 201, aqiHigh: 300 },
      { bpLow: 800, bpHigh: 1600, aqiLow: 301, aqiHigh: 400 },
      { bpLow: 1600, bpHigh: 2100, aqiLow: 401, aqiHigh: 500 },
    ],
  },
};

export function calculatePollutantSubIndex(
  key: PollutantKey,
  concentration: number | null | undefined
): number | null {
  if (
    concentration === null ||
    concentration === undefined ||
    typeof concentration !== 'number' ||
    !Number.isFinite(concentration) ||
    concentration < 0
  ) {
    return null;
  }

  const spec = CPCB_POLLUTANT_SPECS[key];
  const bands = spec.breakpoints;

  for (const band of bands) {
    if (concentration <= band.bpHigh) {
      const spanBp = band.bpHigh - band.bpLow;
      if (spanBp <= 0) return band.aqiLow;
      const raw =
        ((band.aqiHigh - band.aqiLow) / spanBp) * (concentration - band.bpLow) +
        band.aqiLow;
      return Math.max(0, Math.min(500, Math.round(raw)));
    }
  }

  // Above top breakpoint -> cap at 500 (Severe)
  return 500;
}

export interface CpcbAqiResult {
  aqi: number | null;
  dominantPollutantKey: PollutantKey | null;
  dominantPollutantSymbol: string;
  subIndices: Partial<Record<PollutantKey, number>>;
  validPollutantCount: number;
  hasParticulate: boolean;
  isSufficient: boolean;
  validationNote: string | null;
}

/**
 * Computes overall CPCB NAQI using official data-sufficiency rules:
 * Requires at least 3 valid pollutants, including at least one of PM2.5 or PM10.
 */
export function calculateCpcbAqi(
  pollutants: Partial<Record<PollutantKey, number | null | undefined>>
): CpcbAqiResult {
  const subIndices: Partial<Record<PollutantKey, number>> = {};
  let validCount = 0;

  (Object.keys(CPCB_POLLUTANT_SPECS) as PollutantKey[]).forEach((key) => {
    const sub = calculatePollutantSubIndex(key, pollutants[key]);
    if (sub !== null) {
      subIndices[key] = sub;
      validCount += 1;
    }
  });

  const hasParticulate =
    subIndices.pm25 !== undefined || subIndices.pm10 !== undefined;
  const isSufficient = validCount >= 3 && hasParticulate;

  if (validCount === 0) {
    return {
      aqi: null,
      dominantPollutantKey: null,
      dominantPollutantSymbol: 'Unavailable',
      subIndices,
      validPollutantCount: 0,
      hasParticulate: false,
      isSufficient: false,
      validationNote: 'No valid pollutant concentrations provided.',
    };
  }

  let maxSub = -1;
  let dominantKey: PollutantKey | null = null;

  for (const key of Object.keys(subIndices) as PollutantKey[]) {
    const val = subIndices[key];
    if (typeof val === 'number' && val > maxSub) {
      maxSub = val;
      dominantKey = key;
    }
  }

  let validationNote: string | null = null;
  if (!isSufficient) {
    if (!hasParticulate) {
      validationNote =
        'Official CPCB NAQI requires at least PM2.5 or PM10 plus two additional pollutants.';
    } else {
      validationNote = `Only ${validCount} valid pollutant(s) provided; official CPCB NAQI requires at least 3 pollutants.`;
    }
  }

  return {
    aqi: isSufficient ? maxSub : null,
    dominantPollutantKey: dominantKey,
    dominantPollutantSymbol: dominantKey
      ? CPCB_POLLUTANT_SPECS[dominantKey].symbol
      : 'Unavailable',
    subIndices,
    validPollutantCount: validCount,
    hasParticulate,
    isSufficient,
    validationNote,
  };
}

export function getCpcbCategoryColorHex(aqi: number | null | undefined): string {
  if (aqi === null || aqi === undefined) return '#64748b';
  if (aqi <= 50) return '#22c55e';
  if (aqi <= 100) return '#34d399';
  if (aqi <= 200) return '#eab308';
  if (aqi <= 300) return '#f97316';
  if (aqi <= 400) return '#ef4444';
  return '#e11d48';
}

export function getAqiBandDescription(meta: AqiCategoryMeta): string {
  return `${meta.label} (${meta.range}): ${meta.description}`;
}

/**
 * Normalizes and validates a raw pollutant concentration against CPCB NAQI expected units:
 * - pm25, pm10, no2, so2, o3 -> µg/m³
 * - co -> mg/m³ (automatically converts µg/m³ to mg/m³ by dividing by 1,000)
 * Rejects NaN, non-finite values, negative values, and unrecognized units.
 */
export function normalizePollutantConcentration(
  key: PollutantKey,
  rawValue: unknown,
  rawUnit?: string | null
): number | null {
  if (typeof rawValue !== 'number' || !Number.isFinite(rawValue) || rawValue < 0) {
    return null;
  }

  const unit = (rawUnit ?? CPCB_POLLUTANT_SPECS[key].unit)
    .trim()
    .toLowerCase()
    .replace(/\u03bc/g, 'µ')
    .replace(/\u00b5/g, 'µ')
    .replace(/\s+/g, '');

  const isUg = unit === 'µg/m³' || unit === 'ug/m³' || unit === 'µg/m3' || unit === 'ug/m3';
  const isMg = unit === 'mg/m³' || unit === 'mg/m3';

  if (key === 'co') {
    if (isMg) {
      return Number(rawValue.toFixed(3));
    }
    if (isUg) {
      return Number((rawValue / 1000).toFixed(3));
    }
    return null;
  }

  if (isUg) {
    return Number(rawValue.toFixed(1));
  }
  if (isMg) {
    return Number((rawValue * 1000).toFixed(1));
  }
  return null;
}

/**
 * Validates an ISO-8601 observation timestamp against skew and staleness bounds.
 */
export function validateObservationTimestamp(
  isoString: string | null | undefined,
  options?: { maxFutureSkewMs?: number; maxAgeMs?: number; nowMs?: number }
): { valid: boolean; epochMs: number | null; reason?: string } {
  if (!isoString || typeof isoString !== 'string') {
    return { valid: false, epochMs: null, reason: 'Missing observation timestamp.' };
  }
  const epochMs = Date.parse(isoString);
  if (!Number.isFinite(epochMs)) {
    return { valid: false, epochMs: null, reason: 'Unparseable observation timestamp.' };
  }
  const nowMs = options?.nowMs ?? Date.now();
  const maxFutureSkewMs = options?.maxFutureSkewMs ?? 45 * 60 * 1000;
  if (epochMs - nowMs > maxFutureSkewMs) {
    return {
      valid: false,
      epochMs,
      reason: 'Observation timestamp is unexpectedly far in the future.',
    };
  }
  if (typeof options?.maxAgeMs === 'number' && nowMs - epochMs > options.maxAgeMs) {
    return {
      valid: false,
      epochMs,
      reason: 'Observation timestamp exceeds freshness window.',
    };
  }
  return { valid: true, epochMs };
}

