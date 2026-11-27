import {
  calculateCpcbAqi,
  normalizePollutantConcentration,
  validateObservationTimestamp,
} from '../src/utils/cpcbAqi.ts';
import type {
  DailyPoint,
  DataProvenance,
  HourlyPoint,
  LiveAirQualityPayload,
  PollutantKey,
  WeatherSnapshot,
} from '../src/types/airQuality.ts';

export class AirQualityUpstreamError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 503, code = 'UPSTREAM_UNAVAILABLE') {
    super(message);
    this.name = 'AirQualityUpstreamError';
    this.status = status;
    this.code = code;
  }
}

interface CacheEntry {
  expiresAtMs: number;
  payload: LiveAirQualityPayload;
}

const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const RATE_WINDOW_MS = 60 * 1000; // 1 minute
const MAX_REQUESTS_PER_WINDOW = 45;
const REFRESH_COOLDOWN_MS = 15 * 1000; // 15 seconds between manual refresh bypasses

const aqCache = new Map<string, CacheEntry>();
const ipRequestHistory = new Map<string, number[]>();
const refreshCooldownMap = new Map<string, number>();

export function formatCoordinatesLabel(lat: number, lng: number): string {
  const latDir = lat >= 0 ? 'N' : 'S';
  const lngDir = lng >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(4)}° ${latDir}, ${Math.abs(lng).toFixed(4)}° ${lngDir}`;
}

export function checkRateLimit(
  clientIp: string,
  cacheKey: string,
  bypassCache: boolean
): { allowed: boolean; retryAfterSeconds?: number; message?: string } {
  const now = Date.now();
  const prev = ipRequestHistory.get(clientIp) ?? [];
  const recent = prev.filter((ts) => now - ts < RATE_WINDOW_MS);

  if (recent.length >= MAX_REQUESTS_PER_WINDOW) {
    const oldest = recent[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((RATE_WINDOW_MS - (now - oldest)) / 1000));
    ipRequestHistory.set(clientIp, recent);
    return {
      allowed: false,
      retryAfterSeconds,
      message: `Air quality request rate limit reached. Please wait ${retryAfterSeconds}s and retry.`,
    };
  }

  if (bypassCache) {
    const cooldownKey = `${clientIp}:${cacheKey}`;
    const lastRefresh = refreshCooldownMap.get(cooldownKey) ?? 0;
    const elapsed = now - lastRefresh;
    if (elapsed < REFRESH_COOLDOWN_MS) {
      const retryAfterSeconds = Math.max(1, Math.ceil((REFRESH_COOLDOWN_MS - elapsed) / 1000));
      return {
        allowed: false,
        retryAfterSeconds,
        message: `Manual refresh cooldown active. Please wait ${retryAfterSeconds}s before refreshing again.`,
      };
    }
    refreshCooldownMap.set(cooldownKey, now);
  }

  recent.push(now);
  ipRequestHistory.set(clientIp, recent);
  return { allowed: true };
}

function formatOffsetSuffix(utcOffsetSeconds: number): string {
  const sign = utcOffsetSeconds >= 0 ? '+' : '-';
  const abs = Math.abs(Math.round(utcOffsetSeconds));
  const hrs = Math.floor(abs / 3600);
  const mins = Math.floor((abs % 3600) / 60);
  return `${sign}${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

function toIsoWithOffset(localTimeStr: string, utcOffsetSeconds: number): string {
  if (/[zZ]$|[+-]\d{2}:\d{2}$/.test(localTimeStr)) {
    return localTimeStr;
  }
  const hasSeconds = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(localTimeStr);
  const base = hasSeconds ? localTimeStr : `${localTimeStr}:00`;
  return `${base}${formatOffsetSuffix(utcOffsetSeconds)}`;
}

function formatIstTimestamp(isoString: string): string {
  const dt = new Date(isoString);
  if (Number.isNaN(dt.getTime())) return isoString;
  return (
    new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(dt) + ' IST'
  );
}

function compassDirectionFromDegrees(deg: unknown): string {
  if (typeof deg !== 'number' || !Number.isFinite(deg)) return 'N/A';
  const dirs = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  const idx = Math.round(((deg % 360) + 360) % 360 / 22.5) % 16;
  return dirs[idx] ?? 'N/A';
}

function computeMean(values: number[]): number | null {
  if (values.length === 0) return null;
  const sum = values.reduce((acc, v) => acc + v, 0);
  return sum / values.length;
}

interface OpenMeteoAqResponse {
  utc_offset_seconds?: number;
  current_units?: Record<string, string>;
  current?: {
    time?: string;
    pm10?: number | null;
    pm2_5?: number | null;
    carbon_monoxide?: number | null;
    nitrogen_dioxide?: number | null;
    sulphur_dioxide?: number | null;
    ozone?: number | null;
  };
  hourly_units?: Record<string, string>;
  hourly?: {
    time?: string[];
    pm10?: Array<number | null>;
    pm2_5?: Array<number | null>;
    carbon_monoxide?: Array<number | null>;
    nitrogen_dioxide?: Array<number | null>;
    sulphur_dioxide?: Array<number | null>;
    ozone?: Array<number | null>;
  };
  error?: boolean;
  reason?: string;
}

interface OpenMeteoWeatherResponse {
  current?: {
    time?: string;
    temperature_2m?: number;
    relative_humidity_2m?: number;
    wind_speed_10m?: number;
    wind_direction_10m?: number;
    pressure_msl?: number;
  };
  hourly?: {
    time?: string[];
    uv_index?: Array<number | null>;
  };
}

interface NormalizedHourRecord {
  dateStr: string;
  hourLabel: string;
  hour24: number;
  iso: string;
  epochMs: number;
  isForecast: boolean;
  pollutants: Record<PollutantKey, number | null>;
}

function buildNormalizedHours(data: OpenMeteoAqResponse, obsEpochMs: number): NormalizedHourRecord[] {
  const offsetSec = typeof data.utc_offset_seconds === 'number' ? data.utc_offset_seconds : 19800;
  const times = data.hourly?.time ?? [];
  const units = data.hourly_units ?? {};

  const pm25Arr = data.hourly?.pm2_5 ?? [];
  const pm10Arr = data.hourly?.pm10 ?? [];
  const no2Arr = data.hourly?.nitrogen_dioxide ?? [];
  const so2Arr = data.hourly?.sulphur_dioxide ?? [];
  const coArr = data.hourly?.carbon_monoxide ?? [];
  const o3Arr = data.hourly?.ozone ?? [];

  const records: NormalizedHourRecord[] = [];
  for (let i = 0; i < times.length; i++) {
    const rawTime = times[i];
    if (typeof rawTime !== 'string' || rawTime.length < 16) continue;
    const iso = toIsoWithOffset(rawTime, offsetSec);
    const epochMs = Date.parse(iso);
    if (!Number.isFinite(epochMs)) continue;

    const dateStr = rawTime.slice(0, 10);
    const hourLabel = rawTime.slice(11, 16);
    const hour24 = Number(rawTime.slice(11, 13));
    if (!Number.isFinite(hour24)) continue;

    records.push({
      dateStr,
      hourLabel,
      hour24,
      iso,
      epochMs,
      isForecast: epochMs > obsEpochMs,
      pollutants: {
        pm25: normalizePollutantConcentration('pm25', pm25Arr[i], units.pm2_5),
        pm10: normalizePollutantConcentration('pm10', pm10Arr[i], units.pm10),
        no2: normalizePollutantConcentration('no2', no2Arr[i], units.nitrogen_dioxide),
        so2: normalizePollutantConcentration('so2', so2Arr[i], units.sulphur_dioxide),
        co: normalizePollutantConcentration('co', coArr[i], units.carbon_monoxide),
        o3: normalizePollutantConcentration('o3', o3Arr[i], units.ozone),
      },
    });
  }
  return records;
}

function computeCpcbWindowMeans(
  pastHours: NormalizedHourRecord[]
): {
  pollutants: Record<PollutantKey, number | null>;
  windowSummary: string;
} {
  const last24 = pastHours.slice(-24);
  const last8 = pastHours.slice(-8);

  const collect = (slice: NormalizedHourRecord[], key: PollutantKey): number[] =>
    slice
      .map((h) => h.pollutants[key])
      .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));

  const pm25Vals = collect(last24, 'pm25');
  const pm10Vals = collect(last24, 'pm10');
  const no2Vals = collect(last24, 'no2');
  const so2Vals = collect(last24, 'so2');
  const coVals = collect(last8, 'co');
  const o3Vals = collect(last8, 'o3');

  // Official CPCB requires sufficient valid hours in the 24h/8h averaging windows (>= 50% minimum, ideally >= 16/24 and >= 6/8)
  const round1 = (v: number | null) => (v !== null ? Number(v.toFixed(1)) : null);
  const round3 = (v: number | null) => (v !== null ? Number(v.toFixed(3)) : null);

  const pollutants: Record<PollutantKey, number | null> = {
    pm25: pm25Vals.length >= 12 ? round1(computeMean(pm25Vals)) : null,
    pm10: pm10Vals.length >= 12 ? round1(computeMean(pm10Vals)) : null,
    no2: no2Vals.length >= 12 ? round1(computeMean(no2Vals)) : null,
    so2: so2Vals.length >= 12 ? round1(computeMean(so2Vals)) : null,
    co: coVals.length >= 4 ? round3(computeMean(coVals)) : null,
    o3: o3Vals.length >= 4 ? round1(computeMean(o3Vals)) : null,
  };

  const windowSummary = `CPCB NAQI calculated from trailing 24-hr mean (PM2.5: ${pm25Vals.length}/24h, PM10: ${pm10Vals.length}/24h, NO₂: ${no2Vals.length}/24h, SO₂: ${so2Vals.length}/24h) and trailing 8-hr mean (CO: ${coVals.length}/8h, O₃: ${o3Vals.length}/8h; CO converted µg/m³ → mg/m³).`;

  return { pollutants, windowSummary };
}

function toHourlyTrendPoints(records: NormalizedHourRecord[], mode: 'live' | 'historical'): HourlyPoint[] {
  return records.map((rec) => {
    const res = calculateCpcbAqi(rec.pollutants);
    return {
      hourLabel: rec.hourLabel,
      hour24: rec.hour24,
      aqi: res.aqi ?? 0,
      pm25: rec.pollutants.pm25 ?? 0,
      o3: Math.round(rec.pollutants.o3 ?? 0),
      dominantPollutant: res.dominantPollutantSymbol,
      urbanFactor:
        mode === 'historical'
          ? 'Verified CAMS hourly archive estimate'
          : rec.isForecast
          ? 'CAMS hourly atmospheric model forecast'
          : 'Verified CAMS hourly model estimate',
      isForecast: mode === 'historical' ? false : rec.isForecast,
      timestampIso: rec.iso,
    };
  });
}

function buildDailySeriesFromRecords(
  records: NormalizedHourRecord[],
  todayDateStr: string,
  mode: 'live' | 'historical'
): DailyPoint[] {
  const byDate = new Map<string, NormalizedHourRecord[]>();
  for (const rec of records) {
    const arr = byDate.get(rec.dateStr) ?? [];
    arr.push(rec);
    byDate.set(rec.dateStr, arr);
  }

  const weekdayFmt = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
  });
  const dateFmt = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
  });

  const sortedDates = [...byDate.keys()].sort();
  const points: DailyPoint[] = [];

  for (const dStr of sortedDates) {
    const dayRecs = byDate.get(dStr) ?? [];
    if (dayRecs.length < 12) continue;

    const day24Mean = (key: PollutantKey): number | null => {
      const vals = dayRecs
        .map((r) => r.pollutants[key])
        .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
      if (vals.length < 12) return null;
      const m = computeMean(vals);
      return m === null ? null : key === 'co' ? Number(m.toFixed(3)) : Number(m.toFixed(1));
    };

    // For 8-hour pollutants (CO, O3), CPCB daily standard uses max 8-hr rolling mean across the day
    const dayMax8hMean = (key: PollutantKey): number | null => {
      if (dayRecs.length < 8) return day24Mean(key);
      let maxMean = -1;
      for (let i = 0; i <= dayRecs.length - 8; i++) {
        const win = dayRecs
          .slice(i, i + 8)
          .map((r) => r.pollutants[key])
          .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
        if (win.length >= 6) {
          const m = computeMean(win);
          if (m !== null && m > maxMean) maxMean = m;
        }
      }
      if (maxMean < 0) return day24Mean(key);
      return key === 'co' ? Number(maxMean.toFixed(3)) : Number(maxMean.toFixed(1));
    };

    const dailyPollutants: Record<PollutantKey, number | null> = {
      pm25: day24Mean('pm25'),
      pm10: day24Mean('pm10'),
      no2: day24Mean('no2'),
      so2: day24Mean('so2'),
      co: dayMax8hMean('co'),
      o3: dayMax8hMean('o3'),
    };

    const dailyCpcb = calculateCpcbAqi(dailyPollutants);
    if (!dailyCpcb.isSufficient || dailyCpcb.aqi === null) continue;

    const hourlyAqis = dayRecs
      .map((r) => calculateCpcbAqi(r.pollutants).aqi)
      .filter((a): a is number => typeof a === 'number' && Number.isFinite(a));

    const midIso = `${dStr}T12:00:00+05:30`;
    const dt = new Date(midIso);
    const isToday = dStr === todayDateStr;

    let condition = 'Verified CAMS historical archive';
    if (mode === 'live') {
      if (isToday) condition = 'Active CAMS daily pattern (observed + forecast hours)';
      else if (dStr < todayDateStr) condition = 'Verified CAMS past day';
      else condition = 'CAMS atmospheric model forecast';
    }

    points.push({
      dayLabel: isToday ? 'Today' : weekdayFmt.format(dt),
      dateLabel: dateFmt.format(dt),
      aqi: dailyCpcb.aqi,
      aqiLow: hourlyAqis.length > 0 ? Math.min(...hourlyAqis) : dailyCpcb.aqi,
      aqiHigh: hourlyAqis.length > 0 ? Math.max(...hourlyAqis) : dailyCpcb.aqi,
      dominantPollutant: dailyCpcb.dominantPollutantSymbol,
      condition,
      isSimulated: false,
    });
  }

  return points.slice(-7);
}

async function fetchOpenMeteoWeather(lat: number, lng: number): Promise<WeatherSnapshot | null> {
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m,pressure_msl&hourly=uv_index&forecast_days=1&timezone=Asia%2FKolkata`;
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return null;
    const data = (await res.json()) as OpenMeteoWeatherResponse;
    const cur = data.current;
    if (!cur || typeof cur.temperature_2m !== 'number') return null;

    const currentHourPrefix = typeof cur.time === 'string' ? cur.time.slice(0, 13) : '';
    const uvIdxPos = (data.hourly?.time ?? []).findIndex((t) => t.startsWith(currentHourPrefix));
    const rawUv = uvIdxPos >= 0 ? data.hourly?.uv_index?.[uvIdxPos] : undefined;

    return {
      tempC: Math.round(cur.temperature_2m),
      humidityPct: Math.round(cur.relative_humidity_2m ?? 0),
      windKmh: Math.round(cur.wind_speed_10m ?? 0),
      windDirection: compassDirectionFromDegrees(cur.wind_direction_10m),
      pressureHpa: Math.round(cur.pressure_msl ?? 1013),
      uvIndex: typeof rawUv === 'number' && Number.isFinite(rawUv) ? Number(rawUv.toFixed(1)) : 0,
    };
  } catch {
    return null;
  }
}

interface OpenAqLocationItem {
  id: number;
  name?: string;
  locality?: string | null;
  distance?: number;
  owner?: { name?: string };
  provider?: { name?: string };
  sensors?: Array<{
    id: number;
    parameter?: { name?: string; units?: string };
  }>;
}

interface OpenAqLatestItem {
  sensorsId: number;
  value?: number;
  datetime?: { utc?: string; local?: string };
}

async function tryFetchOpenAqStation(
  lat: number,
  lng: number,
  city: string
): Promise<{
  stationName: string;
  providerAttribution: string;
  distanceKm: number | null;
  observedAtIso: string;
  pollutants: Record<PollutantKey, number | null>;
} | null> {
  const apiKey = process.env.OPENAQ_API_KEY?.trim();
  if (!apiKey) return null;

  try {
    const locUrl = `https://api.openaq.org/v3/locations?coordinates=${lat},${lng}&radius=25000&limit=5`;
    const locRes = await fetch(locUrl, {
      headers: { 'X-API-Key': apiKey, Accept: 'application/json' },
      signal: AbortSignal.timeout(5000),
    });
    if (!locRes.ok) return null;

    const locJson = (await locRes.json()) as { results?: OpenAqLocationItem[] };
    const locations = locJson.results ?? [];

    for (const loc of locations) {
      const sensorMap = new Map<number, { key: PollutantKey; unit: string }>();
      for (const s of loc.sensors ?? []) {
        const pName = (s.parameter?.name ?? '').toLowerCase();
        const unit = s.parameter?.units ?? '';
        let key: PollutantKey | null = null;
        if (pName === 'pm25') key = 'pm25';
        else if (pName === 'pm10') key = 'pm10';
        else if (pName === 'no2') key = 'no2';
        else if (pName === 'so2') key = 'so2';
        else if (pName === 'co') key = 'co';
        else if (pName === 'o3') key = 'o3';
        if (key) sensorMap.set(s.id, { key, unit });
      }

      if (sensorMap.size < 3) continue;

      const latestRes = await fetch(`https://api.openaq.org/v3/locations/${loc.id}/latest`, {
        headers: { 'X-API-Key': apiKey, Accept: 'application/json' },
        signal: AbortSignal.timeout(5000),
      });
      if (!latestRes.ok) continue;

      const latestJson = (await latestRes.json()) as { results?: OpenAqLatestItem[] };
      const pollutants: Record<PollutantKey, number | null> = {
        pm25: null,
        pm10: null,
        no2: null,
        so2: null,
        co: null,
        o3: null,
      };
      let newestEpoch = 0;
      let newestIso = '';

      for (const item of latestJson.results ?? []) {
        const meta = sensorMap.get(item.sensorsId);
        if (!meta) continue;
        const iso = item.datetime?.utc || item.datetime?.local;
        const tsCheck = validateObservationTimestamp(iso, {
          maxAgeMs: 24 * 60 * 60 * 1000,
        });
        if (!tsCheck.valid || tsCheck.epochMs === null) continue;

        const normVal = normalizePollutantConcentration(meta.key, item.value, meta.unit);
        if (normVal === null) continue;

        pollutants[meta.key] = normVal;
        if (tsCheck.epochMs > newestEpoch && iso) {
          newestEpoch = tsCheck.epochMs;
          newestIso = iso;
        }
      }

      const cpcb = calculateCpcbAqi(pollutants);
      if (cpcb.isSufficient && newestIso) {
        const providerName = loc.provider?.name || loc.owner?.name || 'OpenAQ Ground Network';
        return {
          stationName: loc.name || `${city} Monitoring Station`,
          providerAttribution: `${providerName} via OpenAQ v3`,
          distanceKm:
            typeof loc.distance === 'number' ? Number((loc.distance / 1000).toFixed(1)) : null,
          observedAtIso: newestIso,
          pollutants,
        };
      }
    }
    return null;
  } catch {
    return null;
  }
}

export async function getVerifiedAirQuality(params: {
  lat: number;
  lng: number;
  city: string;
  mode: 'live' | 'historical';
  refresh?: boolean;
}): Promise<LiveAirQualityPayload> {
  const { lat, lng, city, mode, refresh = false } = params;
  const cacheKey = `${mode}:${lat.toFixed(2)}:${lng.toFixed(2)}`;

  if (!refresh) {
    const cached = aqCache.get(cacheKey);
    if (cached && cached.expiresAtMs > Date.now()) {
      return {
        ...cached.payload,
        provenance: {
          ...cached.payload.provenance,
          cacheHit: true,
        },
      };
    }
  }

  const pastDays = mode === 'historical' ? 7 : 2;
  const forecastDays = mode === 'historical' ? 1 : 5;
  const aqUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lng}&current=pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone&hourly=pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone&past_days=${pastDays}&forecast_days=${forecastDays}&timezone=Asia%2FKolkata`;

  const [aqFetchResult, weatherSnapshot, openAqResult] = await Promise.all([
    fetch(aqUrl, { signal: AbortSignal.timeout(8500) }).catch((err: unknown) => err),
    fetchOpenMeteoWeather(lat, lng),
    mode === 'live' ? tryFetchOpenAqStation(lat, lng, city) : Promise.resolve(null),
  ]);

  if (aqFetchResult instanceof Error || !(aqFetchResult instanceof Response)) {
    throw new AirQualityUpstreamError(
      'Unable to reach Open-Meteo Air Quality service within timeout.',
      503,
      'OPEN_METEO_TIMEOUT'
    );
  }

  if (!aqFetchResult.ok) {
    throw new AirQualityUpstreamError(
      `Open-Meteo Air Quality returned HTTP ${aqFetchResult.status}.`,
      aqFetchResult.status === 429 ? 429 : 502,
      'OPEN_METEO_HTTP_ERROR'
    );
  }

  const aqJson = (await aqFetchResult.json()) as OpenMeteoAqResponse;
  if (aqJson.error) {
    throw new AirQualityUpstreamError(
      aqJson.reason || 'Upstream air quality provider returned an error payload.',
      502,
      'OPEN_METEO_API_ERROR'
    );
  }

  const offsetSec = typeof aqJson.utc_offset_seconds === 'number' ? aqJson.utc_offset_seconds : 19800;
  const rawCurrentTime = aqJson.current?.time;
  if (!rawCurrentTime) {
    throw new AirQualityUpstreamError(
      'Upstream air quality response omitted current observation timestamp.',
      502,
      'MISSING_TIMESTAMP'
    );
  }

  const obsIso = toIsoWithOffset(rawCurrentTime, offsetSec);
  const tsCheck = validateObservationTimestamp(obsIso, {
    maxFutureSkewMs: 60 * 60 * 1000,
    maxAgeMs: 48 * 60 * 60 * 1000,
  });

  if (!tsCheck.valid || tsCheck.epochMs === null) {
    throw new AirQualityUpstreamError(
      tsCheck.reason || 'Observation timestamp failed freshness validation.',
      502,
      'INVALID_TIMESTAMP'
    );
  }

  const obsEpochMs = tsCheck.epochMs;
  const todayDateStr = rawCurrentTime.slice(0, 10);
  const allRecords = buildNormalizedHours(aqJson, obsEpochMs);
  const pastRecords = allRecords.filter((r) => !r.isForecast);

  if (pastRecords.length < 12) {
    throw new AirQualityUpstreamError(
      'Insufficient verified hourly pollutant records returned for CPCB 24h/8h averaging.',
      422,
      'INSUFFICIENT_HOURLY_WINDOW'
    );
  }

  // If OpenAQ verified ground station returned sufficient live measurements, prefer it for headline AQI
  // without ever mixing Open-Meteo values into the OpenAQ station calculation!
  if (mode === 'live' && openAqResult) {
    const stationCpcb = calculateCpcbAqi(openAqResult.pollutants);
    if (stationCpcb.isSufficient && stationCpcb.aqi !== null) {
      const todayRecords = allRecords.filter((r) => r.dateStr === todayDateStr);
      const hourlyTrend = toHourlyTrendPoints(
        todayRecords.length === 24 ? todayRecords : pastRecords.slice(-24),
        'live'
      );
      const weeklyTrend = buildDailySeriesFromRecords(allRecords, todayDateStr, 'live');
      const stationIso = openAqResult.observedAtIso;

      const provenance: DataProvenance = {
        status: 'live_verified',
        providerName: `${openAqResult.stationName} (${openAqResult.providerAttribution})`,
        providerType: 'ground_station',
        attribution: `Ground station measurements from ${openAqResult.providerAttribution}. Hourly regional trend & weather supplemented transparently by Open-Meteo / Copernicus CAMS (CC BY 4.0) without mixing into headline AQI.`,
        observedAtIso: stationIso,
        observedAtDisplay: formatIstTimestamp(stationIso),
        locationLabel: city,
        coordinatesLabel: formatCoordinatesLabel(lat, lng),
        averagingNote:
          'Headline CPCB NAQI computed strictly from validated OpenAQ station sensor readings (never mixed with model/demo data).',
        limitations:
          'Ground station snapshots reflect instantaneous/hourly station reporting rather than full 24h rolling means where OpenAQ exposes latest values only.',
        validPollutantCount: stationCpcb.validPollutantCount,
        isCpcbSufficient: true,
        validationNote: stationCpcb.validationNote,
        cacheHit: false,
        stationName: openAqResult.stationName,
        stationDistanceKm: openAqResult.distanceKm,
      };

      const payload: LiveAirQualityPayload = {
        location: { city, lat, lng },
        aqi: stationCpcb.aqi,
        dominantPollutant: stationCpcb.dominantPollutantSymbol,
        pollutants: openAqResult.pollutants,
        subIndices: stationCpcb.subIndices,
        hourlyTrend,
        weeklyTrend,
        weather: weatherSnapshot,
        weatherSource: weatherSnapshot ? 'Open-Meteo Weather API (CC BY 4.0)' : null,
        provenance,
      };
      aqCache.set(cacheKey, { expiresAtMs: Date.now() + CACHE_TTL_MS, payload });
      return payload;
    }
  }

  // Open-Meteo / Copernicus CAMS Verified Model Feed (Live or Past-7-Day Historical)
  const { pollutants: averagedPollutants, windowSummary } = computeCpcbWindowMeans(pastRecords);
  const cpcb = calculateCpcbAqi(averagedPollutants);

  if (!cpcb.isSufficient || cpcb.aqi === null) {
    throw new AirQualityUpstreamError(
      cpcb.validationNote || 'Insufficient validated pollutants from Open-Meteo for CPCB NAQI.',
      422,
      'CPCB_INSUFFICIENT_DATA'
    );
  }

  const todayRecords = allRecords.filter((r) => r.dateStr === todayDateStr);
  const hourlySource =
    mode === 'historical'
      ? pastRecords.slice(-24)
      : todayRecords.length >= 18
      ? todayRecords
      : allRecords.slice(0, 24);

  const hourlyTrend = toHourlyTrendPoints(hourlySource, mode);
  const weeklyTrend = buildDailySeriesFromRecords(
    mode === 'historical' ? pastRecords : allRecords,
    todayDateStr,
    mode
  );

  const provenance: DataProvenance =
    mode === 'historical'
      ? {
          status: 'historical_verified',
          providerName: 'Open-Meteo Air Quality Archive / Copernicus CAMS (Past 7 Days)',
          providerType: 'atmospheric_model',
          attribution:
            'Historical air-quality data derived from Copernicus Atmosphere Monitoring Service (CAMS) via Open-Meteo (CC BY 4.0). Not official CPCB CAAQMS ground-station readings.',
          licenseNote: 'CC BY 4.0 (Non-commercial open attribution required)',
          observedAtIso: obsIso,
          observedAtDisplay: formatIstTimestamp(obsIso),
          locationLabel: city,
          coordinatesLabel: formatCoordinatesLabel(lat, lng),
          averagingNote: windowSummary,
          limitations:
            'CAMS atmospheric reanalysis/model operates on an ~11–40 km spatial grid and may smooth sharp roadside or intersection spikes compared to CPCB ground stations.',
          validPollutantCount: cpcb.validPollutantCount,
          isCpcbSufficient: cpcb.isSufficient,
          validationNote: cpcb.validationNote,
          cacheHit: false,
        }
      : {
          status: 'live_verified',
          providerName: 'Open-Meteo Air Quality / Copernicus CAMS Atmospheric Model',
          providerType: 'atmospheric_model',
          attribution:
            'Live atmospheric model data from Copernicus Atmosphere Monitoring Service (CAMS) via Open-Meteo (CC BY 4.0). Model-derived grid estimate — not an official CPCB CAAQMS ground station reading.',
          licenseNote: 'CC BY 4.0 (Non-commercial open attribution required)',
          observedAtIso: obsIso,
          observedAtDisplay: formatIstTimestamp(obsIso),
          locationLabel: city,
          coordinatesLabel: formatCoordinatesLabel(lat, lng),
          averagingNote: windowSummary,
          limitations:
            'Represents regional ~11–40 km atmospheric model concentrations rather than hyper-local curb-side CPCB/DPCC ground monitors; CO converted from µg/m³ to mg/m³ before CPCB breakpoint calculation.',
          validPollutantCount: cpcb.validPollutantCount,
          isCpcbSufficient: cpcb.isSufficient,
          validationNote: cpcb.validationNote,
          cacheHit: false,
        };

  const payload: LiveAirQualityPayload = {
    location: { city, lat, lng },
    aqi: cpcb.aqi,
    dominantPollutant: cpcb.dominantPollutantSymbol,
    pollutants: averagedPollutants,
    subIndices: cpcb.subIndices,
    hourlyTrend,
    weeklyTrend,
    weather: weatherSnapshot,
    weatherSource: weatherSnapshot ? 'Open-Meteo Weather API (CC BY 4.0)' : null,
    provenance,
  };

  aqCache.set(cacheKey, { expiresAtMs: Date.now() + CACHE_TTL_MS, payload });
  return payload;
}
