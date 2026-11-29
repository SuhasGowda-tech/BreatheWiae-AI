import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  AirQualityUpstreamError,
  checkRateLimit,
  getVerifiedAirQuality,
} from './server/airQualityService.ts';
import { retrieveRelevantKnowledge } from './server/environmentalKnowledgeBase.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const isProd = process.env.NODE_ENV === 'production';

interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

interface PollutantSnapshot {
  key: string;
  label: string;
  value: number;
  unit: string;
  subIndexAqi?: number;
}

interface HourlyPointPayload {
  hourLabel: string;
  aqi: number;
  pm25: number;
  o3: number;
  dominantPollutant: string;
  urbanFactor: string;
}

interface ScheduleActivityPayload {
  id: string;
  title: string;
  category: string;
  timeSlot: string;
  environment: 'outdoors' | 'mixed_transit' | 'indoors';
  transportMethod?: string;
  timeConstraint?: 'fixed' | 'flexible_minor' | 'flexible_open';
  priority?: 'essential' | 'high' | 'medium' | 'low';
  durationMinutes: number;
  locationNote?: string;
}

interface AirQualityContextPayload {
  locationName?: string;
  region?: string;
  aqi?: number;
  category?: string;
  dominantPollutant?: string;
  scenarioLabel?: string;
  dataMode?: string;
  providerName?: string;
  observedAt?: string;
  lifeMode?: string;
  commuteMode?: string;
  outdoorDuration?: string;
  emergencyModeActive?: boolean;
  weather?: {
    tempC: number;
    humidityPct: number;
    windKmh: number;
  };
  pollutants?: PollutantSnapshot[];
  hourlyHighlights?: {
    cleanestWindow?: string;
    peakWindow?: string;
  };
  plannerActivities?: {
    title: string;
    timeSlot: string;
    environment: string;
    transportMethod?: string;
    timeConstraint?: string;
  }[];
  simulatorSummary?: {
    scenarioTitle: string;
    preference: string;
    topOptionTitle: string;
    topOptionAqi: number;
  };
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const LANGUAGE_NAMES: Record<string, string> = {
  en: 'English',
  hi: 'Hindi (हिन्दी)',
  kn: 'Kannada (ಕನ್ನಡ)',
  ta: 'Tamil (தமிழ்)',
  te: 'Telugu (తెలుగు)',
  ml: 'Malayalam (മലയാളം)',
  mr: 'Marathi (मराठी)',
};

function buildSystemInstruction(
  ctx?: AirQualityContextPayload,
  langCode: string = 'en',
  knowledgeBlock: string = ''
): string {
  const isVerifiedFeed =
    typeof ctx?.dataMode === 'string' &&
    (ctx.dataMode.toLowerCase().includes('live verified') ||
      ctx.dataMode.toLowerCase().includes('historical verified'));

  const base = [
    'You are BreatheWise AI — "Plan Your Day, Not Just Your AQI.", an India-focused Air Quality Intelligence & Daily Planning Assistant.',
    'Follow Indian National Air Quality Index (CPCB NAQI) bands: 0-50 Good, 51-100 Satisfactory, 101-200 Moderately Polluted, 201-300 Poor, 301-400 Very Poor, 401-500 Severe.',
    'Specialize in Indian urban contexts: metro/AC bus vs two-wheeler/auto commutes, resuspended PM10 road dust, morning/evening temperature inversions trapping PM2.5, afternoon ozone, construction dust, and indoor filtration/ventilation.',
    isVerifiedFeed
      ? `HONESTY & ATTRIBUTION RULE: Active readings come from ${ctx?.providerName || 'an authorized external air quality provider'} observed at ${ctx?.observedAt || 'the active timestamp'}. Do NOT describe Copernicus CAMS atmospheric model outputs as official CPCB ground monitoring station readings unless the provider is an explicit CPCB/DPCC ground station. Never fabricate personal exposure doses.`
      : 'HONESTY & TRANSPARENCY RULE: All readings currently active in the workspace are simulated demonstration patterns based on CPCB NAQI breakpoints, NOT verified live CPCB/CAAQMS station telemetry. Never fabricate live readings, official weather forecasts, or exact inhaled dose calculations. Explain relative exposure comparisons as illustrative guidance.',
    'Respect user time constraints: when someone has a fixed college class or office arrival time, suggest transport, route, mask, or preparation adjustments rather than naively telling them to skip work/class.',
    'Keep responses crisp, structured, under ~220 words unless deeper explanation is asked, and avoid medical diagnoses.',
  ];

  if (langCode && langCode !== 'en' && LANGUAGE_NAMES[langCode]) {
    base.push(
      `MULTILINGUAL RULE: Formulate your entire reply naturally in ${LANGUAGE_NAMES[langCode]}. Keep numeric values, AQI scores, pollutant chemical formulas (PM2.5, PM10, NO2, O3, CO, SO2), and measurement units (µg/m³, °C, km/h) accurate and clear.`
    );
  }

  if (knowledgeBlock) {
    base.push(knowledgeBlock);
  }

  if (!ctx || typeof ctx.aqi !== 'number') {
    return base.join(' ');
  }

  const pollutantSummary = Array.isArray(ctx.pollutants)
    ? ctx.pollutants
        .slice(0, 6)
        .map(
          (p) =>
            `${p.label}: ${p.value} ${p.unit}${typeof p.subIndexAqi === 'number' ? ` (Sub-index ${p.subIndexAqi})` : ''}`
        )
        .join('; ')
    : '';

  const plannerText =
    Array.isArray(ctx.plannerActivities) && ctx.plannerActivities.length > 0
      ? ctx.plannerActivities
          .slice(0, 6)
          .map(
            (a) =>
              `  * ${a.timeSlot}: ${a.title} (${a.environment}, ${a.transportMethod || 'unspecified'}, constraint: ${a.timeConstraint || 'flexible'})`
          )
          .join('\n')
      : '';

  const contextBlock = [
    `\nActive Workspace Context (${isVerifiedFeed ? 'Verified External Feed' : 'Simulated Demo Dataset'}):`,
    `- Location: ${ctx.locationName || 'Unknown'} (${ctx.region || 'India'})`,
    `- Data Mode: ${ctx.dataMode || 'Simulated Demo Data'}`,
    ctx.providerName ? `- Source Provider: ${ctx.providerName}` : '',
    ctx.observedAt ? `- Observation Timestamp: ${ctx.observedAt}` : '',
    `- Scenario Condition: ${ctx.scenarioLabel || 'Active Pattern'}`,
    `- CPCB NAQI: ${ctx.aqi} (${ctx.category || 'Unknown'})`,
    `- Dominant Pollutant: ${ctx.dominantPollutant || 'PM2.5'}`,
    ctx.weather
      ? `- Weather Snapshot: ${ctx.weather.tempC}°C, ${ctx.weather.humidityPct}% humidity, ${ctx.weather.windKmh} km/h wind`
      : '',
    pollutantSummary ? `- Pollutant Concentrations: ${pollutantSummary}` : '',
    ctx.hourlyHighlights?.cleanestWindow
      ? `- Cleanest Relative Window: ${ctx.hourlyHighlights.cleanestWindow}`
      : '',
    ctx.hourlyHighlights?.peakWindow
      ? `- Highest Pollution Window: ${ctx.hourlyHighlights.peakWindow}`
      : '',
    plannerText ? `- User Daily Planner Activities:\n${plannerText}` : '',
    ctx.simulatorSummary
      ? `- Active Simulator Comparison: "${ctx.simulatorSummary.scenarioTitle}" (Priority: ${ctx.simulatorSummary.preference}; Highlighted fit: "${ctx.simulatorSummary.topOptionTitle}" at slot NAQI ${ctx.simulatorSummary.topOptionAqi})`
      : '',
  ]
    .filter(Boolean)
    .join('\n');

  return `${base.join(' ')}\n${contextBlock}`;
}

function handleGeminiError(err: unknown, res: express.Response) {
  const errorObj = err as { status?: number; message?: string };
  const status = typeof errorObj?.status === 'number' ? errorObj.status : 500;
  const errorMessage = err instanceof Error ? err.message : String(err);
  console.error('[BreatheWise API] Gemini error:', status, errorMessage);

  if (
    status === 403 ||
    status === 400 ||
    errorMessage.includes('PERMISSION_DENIED') ||
    errorMessage.includes('API_KEY_INVALID')
  ) {
    res.status(403).json({
      error:
        'The server Gemini API key appears invalid or lacks permission. Verify GEMINI_API_KEY in Settings > Secrets.',
    });
    return;
  }

  if (status === 429 || errorMessage.includes('RESOURCE_EXHAUSTED')) {
    res.status(429).json({
      error: 'AI service rate limit reached. Please wait a moment and try again.',
    });
    return;
  }

  if (status === 404 || errorMessage.includes('NOT_FOUND')) {
    res.status(502).json({
      error: 'Requested Gemini model was not found. Please verify the model name.',
    });
    return;
  }

  if (status === 503) {
    res.status(503).json({
      error: 'The Gemini AI service is temporarily unavailable right now.',
    });
    return;
  }

  res.status(500).json({
    error: `Unable to reach BreatheWise AI (${status}). Please try again in a moment.`,
  });
}

async function runWithRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const errStatus = (err as { status?: number })?.status;
      const isTransient = errStatus === 503 || errStatus === 429;
      if (!isTransient || attempt === maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 400 * attempt));
    }
  }
  throw lastError;
}

const aiIpHistory = new Map<string, number[]>();
const AI_RATE_WINDOW_MS = 60 * 1000;
const AI_MAX_PER_MIN = 30;

function checkAiRateLimit(req: express.Request): { allowed: boolean; retryAfterSeconds?: number } {
  const clientIp = req.ip || 'local';
  const now = Date.now();
  const prev = aiIpHistory.get(clientIp) ?? [];
  const recent = prev.filter((ts) => now - ts < AI_RATE_WINDOW_MS);
  if (recent.length >= AI_MAX_PER_MIN) {
    const oldest = recent[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((AI_RATE_WINDOW_MS - (now - oldest)) / 1000));
    aiIpHistory.set(clientIp, recent);
    return { allowed: false, retryAfterSeconds };
  }
  recent.push(now);
  aiIpHistory.set(clientIp, recent);
  return { allowed: true };
}

function validateServerEnv() {
  const hasGemini = Boolean(
    process.env.GEMINI_API_KEY?.trim() && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
  );
  const hasMaps = Boolean(
    (process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY || '').trim() &&
      process.env.VITE_GOOGLE_MAPS_API_KEY !== 'MY_GOOGLE_MAPS_API_KEY'
  );
  const hasOpenAq = Boolean(process.env.OPENAQ_API_KEY?.trim());
  console.log(
    `[BreatheWise Server] Env check | mode=${isProd ? 'production' : 'development'} | gemini=${hasGemini} | maps=${hasMaps} | openaq=${hasOpenAq}`
  );
}

async function startServer() {
  validateServerEnv();
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Security headers (preserve iframe embedding compatibility for AI Studio preview)
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
    res.setHeader('X-DNS-Prefetch-Control', 'off');
    if (isProd) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }

    // Strict same-origin / configured APP_URL CORS check (no wildcard '*')
    const origin = req.headers.origin;
    if (typeof origin === 'string' && origin.length > 0) {
      const requestHost = typeof req.headers.host === 'string' ? req.headers.host.trim() : '';
      const configuredAppUrl = (process.env.APP_URL || '').trim();
      let allowed = false;
      try {
        const originUrl = new URL(origin);
        if (requestHost && originUrl.host === requestHost) allowed = true;
        if (configuredAppUrl && configuredAppUrl !== 'MY_APP_URL') {
          const appHost = new URL(configuredAppUrl).host;
          if (originUrl.host === appHost) allowed = true;
        }
        if (!isProd && (originUrl.hostname === 'localhost' || originUrl.hostname === '127.0.0.1')) {
          allowed = true;
        }
      } catch {
        allowed = false;
      }

      if (allowed) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      }
      if (req.method === 'OPTIONS') {
        res.status(allowed ? 204 : 403).end();
        return;
      }
    }

    next();
  });

  app.use(express.json({ limit: '128kb' }));
  // Nationwide Indian location search
  const locationSearchCache = new Map<string, {
    results: unknown[];
    timestamp: number;
  }>();

  let lastNominatimRequest = 0;

  app.get('/api/location-search', async (req, res) => {
    const query = typeof req.query.q === 'string'
      ? req.query.q.trim().slice(0, 120)
      : '';

    if (query.length < 2) {
      res.status(400).json({ error: 'Enter at least 2 characters.' });
      return;
    }

    const cacheKey = query.toLowerCase();
    const cached = locationSearchCache.get(cacheKey);

    if (cached && Date.now() - cached.timestamp < 24 * 60 * 60 * 1000) {
      res.json({ results: cached.results });
      return;
    }

    try {
      // Respect the public Nominatim limit:
      // no more than one request per second.
      const elapsed = Date.now() - lastNominatimRequest;

      if (elapsed < 1100) {
        res.status(429).json({
          error: 'Please wait a moment before searching again.'
        });
        return;
      }

      lastNominatimRequest = Date.now();

      const url = new URL(
        'https://nominatim.openstreetmap.org/search'
      );

      url.searchParams.set('q', query);
      url.searchParams.set('format', 'jsonv2');
      url.searchParams.set('countrycodes', 'in');
      url.searchParams.set('addressdetails', '1');
      url.searchParams.set('limit', '10');

      const response = await fetch(url, {
        headers: {
          'User-Agent': 'BreatheWise/1.0 (India air quality location search)',
          'Accept': 'application/json'
        },
        signal: AbortSignal.timeout(10000)
      });

       if (!response.ok) {
        console.error('[Location Search] Nominatim status:', response.status);
        throw new Error(`OpenStreetMap search unavailable (${response.status}).`);
      }
      const data = await response.json() as Array<{
        place_id: number;
        lat: string;
        lon: string;
        name?: string;
        display_name: string;
        address?: {
          country?: string;
          state?: string;
          state_district?: string;
          county?: string;
          city?: string;
          town?: string;
          village?: string;
          hamlet?: string;
          suburb?: string;
        };
      }>;

      const results = data.map((place) => ({
        id: place.place_id,
        name:
          place.name ||
          place.address?.village ||
          place.address?.hamlet ||
          place.address?.town ||
          place.address?.city ||
          place.display_name.split(',')[0],
        latitude: Number(place.lat),
        longitude: Number(place.lon),
        country: place.address?.country || 'India',
        admin1: place.address?.state || '',
        admin2:
          place.address?.state_district ||
          place.address?.county ||
          '',
        display_name: place.display_name,
        source: 'openstreetmap'
      }));

      locationSearchCache.set(cacheKey, {
        results,
        timestamp: Date.now()
      });

      res.json({ results });
    } catch (error) {
      console.error('[Location Search] Error:', error);

      res.status(502).json({
        error: 'Location search is temporarily unavailable. Please try again.'
      });
    }
  });

  // Rate limit all Gemini AI routes uniformly
  app.use(
    [
      '/api/plan-day',
      '/api/remix-schedule',
      '/api/explain-tradeoff',
      '/api/assistant/chat',
      '/api/compare-insights',
      '/api/prediction-explain',
      '/api/alert-explain',
    ],
    (req, res, next) => {
      if (req.method !== 'POST') {
        next();
        return;
      }
      const limit = checkAiRateLimit(req);
      if (!limit.allowed) {
        if (limit.retryAfterSeconds) {
          res.setHeader('Retry-After', String(limit.retryAfterSeconds));
        }
        res.status(429).json({
          error: `AI request rate limit reached. Please wait ${limit.retryAfterSeconds ?? 15}s and retry.`,
        });
        return;
      }
      next();
    }
  );

  app.get('/api/health', (_req, res) => {
    const hasKey = Boolean(
      process.env.GEMINI_API_KEY?.trim() && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
    );
    const mapsKey = (
      process.env.VITE_GOOGLE_MAPS_API_KEY ||
      process.env.GOOGLE_MAPS_API_KEY ||
      ''
    ).trim();
    const mapsConfigured = Boolean(
      mapsKey && mapsKey !== 'MY_GOOGLE_MAPS_API_KEY' && mapsKey !== 'YOUR_API_KEY'
    );
    const openAqConfigured = Boolean(process.env.OPENAQ_API_KEY?.trim());
    res.json({
      ok: true,
      assistantConfigured: hasKey,
      mapsConfigured,
      openAqConfigured,
      liveFeedProvider: 'Open-Meteo / Copernicus CAMS Atmospheric Model (CC BY 4.0)',
      liveSensorFeedConnected: true,
      verifiedHistoricalConnected: true,
      checkedAt: new Date().toISOString(),
    });
  });

  app.get('/api/air-quality', async (req, res) => {
    try {
      const latRaw = Number(req.query.lat);
      const lngRaw = Number(req.query.lng);
      const modeRaw = typeof req.query.mode === 'string' ? req.query.mode.trim() : 'live';
      const cityRaw = typeof req.query.city === 'string' ? req.query.city.trim().slice(0, 80) : 'India Location';
      const refresh = req.query.refresh === 'true' || req.query.refresh === '1';

      if (
        !Number.isFinite(latRaw) ||
        !Number.isFinite(lngRaw) ||
        latRaw < -90 ||
        latRaw > 90 ||
        lngRaw < -180 ||
        lngRaw > 180
      ) {
        res.status(400).json({ error: 'Valid finite latitude (-90..90) and longitude (-180..180) are required.' });
        return;
      }

      if (modeRaw !== 'live' && modeRaw !== 'historical') {
        res.status(400).json({ error: 'Query parameter "mode" must be "live" or "historical".' });
        return;
      }

      const clientIp = req.ip || 'local';
      const cacheKey = `${modeRaw}:${latRaw.toFixed(2)}:${lngRaw.toFixed(2)}`;
      const limit = checkRateLimit(clientIp, cacheKey, refresh);
      if (!limit.allowed) {
        if (limit.retryAfterSeconds) {
          res.setHeader('Retry-After', String(limit.retryAfterSeconds));
        }
        res.status(429).json({
          error: limit.message || 'Rate limit exceeded.',
          retryAfterSeconds: limit.retryAfterSeconds ?? 15,
        });
        return;
      }

      const data = await getVerifiedAirQuality({
        lat: latRaw,
        lng: lngRaw,
        city: cityRaw || 'India Location',
        mode: modeRaw,
        refresh,
      });

      res.json(data);
    } catch (err: unknown) {
      if (err instanceof AirQualityUpstreamError) {
        res.status(err.status).json({
          error: err.message,
          code: err.code,
          fallbackRecommended: true,
        });
        return;
      }
      console.error('[BreatheWise API] /api/air-quality unexpected error:', err);
      res.status(503).json({
        error: 'Unable to retrieve verified air quality data right now.',
        code: 'AIR_QUALITY_UNAVAILABLE',
        fallbackRecommended: true,
      });
    }
  });

  app.get('/api/maps-config', (_req, res) => {
    const rawKey = (
      process.env.VITE_GOOGLE_MAPS_API_KEY ||
      process.env.GOOGLE_MAPS_API_KEY ||
      ''
    ).trim();
    const isValid = Boolean(
      rawKey && rawKey !== 'MY_GOOGLE_MAPS_API_KEY' && rawKey !== 'YOUR_API_KEY'
    );
    res.json({
      configured: isValid,
      apiKey: isValid ? rawKey : null,
    });
  });

  // Upgraded AI Daily Planner endpoint (respects fixed time constraints, priority, availability window, and verified/demo provenance)
  async function handlePlanDay(req: express.Request, res: express.Response) {
    try {
      const {
        activities,
        hourlyTrend,
        city,
        dominantPollutant,
        scenarioLabel,
        availabilityWindow,
        provenance,
      } = req.body as {
        activities?: unknown;
        hourlyTrend?: unknown;
        city?: unknown;
        dominantPollutant?: unknown;
        scenarioLabel?: unknown;
        availabilityWindow?: { earliestHour?: unknown; latestHour?: unknown };
        provenance?: {
          status?: unknown;
          providerName?: unknown;
          observedAtDisplay?: unknown;
          limitations?: unknown;
        };
      };

      if (!Array.isArray(activities) || activities.length === 0 || activities.length > 12) {
        res.status(400).json({
          error: 'Please add between 1 and 12 daily activities before running AI planning.',
        });
        return;
      }

      const validActivities: ScheduleActivityPayload[] = activities.filter(
        (item): item is ScheduleActivityPayload =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof (item as ScheduleActivityPayload).id === 'string' &&
          typeof (item as ScheduleActivityPayload).title === 'string' &&
          (item as ScheduleActivityPayload).title.trim().length > 0 &&
          typeof (item as ScheduleActivityPayload).timeSlot === 'string' &&
          /^\d{2}:\d{2}$/.test((item as ScheduleActivityPayload).timeSlot) &&
          ['outdoors', 'mixed_transit', 'indoors'].includes(
            String((item as ScheduleActivityPayload).environment)
          )
      );

      if (validActivities.length === 0) {
        res.status(400).json({ error: 'Invalid schedule activities provided.' });
        return;
      }

      const safeHourly: HourlyPointPayload[] = Array.isArray(hourlyTrend)
        ? hourlyTrend.slice(0, 24).filter(
            (h): h is HourlyPointPayload =>
              Boolean(h) &&
              typeof h === 'object' &&
              typeof (h as HourlyPointPayload).hourLabel === 'string' &&
              typeof (h as HourlyPointPayload).aqi === 'number' &&
              Number.isFinite((h as HourlyPointPayload).aqi) &&
              (h as HourlyPointPayload).aqi > 0
          )
        : [];

      const earliestHour =
        typeof availabilityWindow?.earliestHour === 'number' &&
        Number.isFinite(availabilityWindow.earliestHour)
          ? Math.max(0, Math.min(22, Math.floor(availabilityWindow.earliestHour)))
          : 6;
      const latestHour =
        typeof availabilityWindow?.latestHour === 'number' &&
        Number.isFinite(availabilityWindow.latestHour)
          ? Math.max(earliestHour + 1, Math.min(23, Math.floor(availabilityWindow.latestHour)))
          : 22;

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets, or use Quick Pattern Plan (Local Rules).',
        });
        return;
      }

      const provStatus = typeof provenance?.status === 'string' ? provenance.status : 'simulated_demo';
      const provName =
        typeof provenance?.providerName === 'string'
          ? provenance.providerName.slice(0, 120)
          : 'BreatheWise Simulated Demo Dataset';
      const provObs =
        typeof provenance?.observedAtDisplay === 'string'
          ? provenance.observedAtDisplay.slice(0, 80)
          : 'Demo Snapshot';
      const provLimits =
        typeof provenance?.limitations === 'string'
          ? provenance.limitations.slice(0, 260)
          : '';

      const isVerified = provStatus === 'live_verified' || provStatus === 'historical_verified';

      const hourlySummary =
        safeHourly.length > 0
          ? safeHourly
              .map((h) => `${h.hourLabel}: ${isVerified ? 'CAMS' : 'Demo'} NAQI ${h.aqi} (${h.urbanFactor})`)
              .join('\n')
          : 'NO VALID HOURLY AQI DATA AVAILABLE.';

      const fixedList = validActivities
        .filter((a) => a.timeConstraint === 'fixed')
        .map((a) => `${a.timeSlot} (${a.durationMinutes}m: ${a.title.slice(0, 60)})`);

      const activitySummary = validActivities
        .map(
          (a) =>
            `id=${a.id} | "${a.title.slice(0, 120)}" | category=${a.category} | time=${a.timeSlot} | duration=${a.durationMinutes}m | priority=${a.priority || 'medium'} | env=${a.environment} | transport=${a.transportMethod || 'unspecified'} | timeConstraint=${a.timeConstraint || 'flexible_minor'}${a.locationNote ? ` | corridor="${String(a.locationNote).slice(0, 80)}"` : ''}`
        )
        .join('\n');

      const prompt = [
        `City: ${typeof city === 'string' ? city.slice(0, 80) : 'Indian City'} (Context: ${typeof scenarioLabel === 'string' ? scenarioLabel.slice(0, 80) : 'Active Pattern'})`,
        `Data Source Status: ${provStatus} | Provider: ${provName} | Observed: ${provObs} | Hourly Coverage: ${safeHourly.length}/24 slots`,
        provLimits ? `Data Limitations: ${provLimits}` : '',
        `Dominant Pollutant: ${typeof dominantPollutant === 'string' ? dominantPollutant : 'PM2.5'}`,
        `User Daily Availability Window: ${String(earliestHour).padStart(2, '0')}:00 to ${String(latestHour).padStart(2, '0')}:00`,
        fixedList.length > 0
          ? `Fixed Commitments (Do NOT collide flexible slots with these): ${fixedList.join('; ')}`
          : 'Fixed Commitments: None',
        '',
        'Available Hourly CPCB NAQI Slots (ONLY cite exact hourLabels and NAQI numbers listed below; NEVER invent missing hours):',
        hourlySummary,
        '',
        'User Planned Activities:',
        activitySummary,
        '',
        'Task: Analyze each activity and recommend practical, conflict-free adjustments.',
        'Critical Rules:',
        '- Preserve exact activityId from input.',
        '- RESPECT timeConstraint strictly:',
        '  * If timeConstraint is "fixed", NEVER move suggestedTime away from the user time! Keep suggestedTime equal to original time and instead suggest enclosed transit (Metro/AC bus), route setback, N95 mask, or moving pure exercise indoors.',
        '  * If timeConstraint is "flexible_minor", you may shift within ±1–2 hours inside the Availability Window if a meaningfully lower-NAQI slot exists without colliding with fixed commitments.',
        '  * If timeConstraint is "flexible_open", you may shift to a lower-NAQI daytime slot inside the Availability Window without colliding with fixed commitments, or suggest indoors if all open slots remain >= 201.',
        '- SAFETY & ACCURACY: Never guarantee that any time slot is "safe". Never present relative exposure comparisons as medical risk or actual inhaled pollution dose. If an activity hour is missing from Available Hourly Slots, state that data is unavailable, keep the slot unchanged, and set confidenceLevel to "limited".',
        '- Explain every recommendation specifically using the selected city hourly NAQI values, dominant pollutant, activity priority, duration, and transport context.',
        '- Choose suggestedTransport from: walking, two_wheeler, public_transit, auto_cab, car, none_indoor.',
        '- Choose suggestedEnvironment from: outdoors, mixed_transit, indoors.',
        '- Set confidenceLevel ("high" | "moderate" | "limited") and confidenceReason accurately reflecting source status (live/historical CAMS model vs simulated demo) and hourly coverage.',
      ]
        .filter(Boolean)
        .join('\n');

      const response = await runWithRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            systemInstruction:
              'You are the BreatheWise AI Daily Planner for Indian cities. Output strictly valid JSON matching the schema. Never invent missing AQI data or guarantee safety.',
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                summary: {
                  type: Type.STRING,
                  description: 'Concise 1-2 sentence overview of the suggested day plan grounded in the city data.',
                },
                suggestions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      activityId: { type: Type.STRING },
                      actionType: {
                        type: Type.STRING,
                        description:
                          'One of: change_time, switch_indoor, adapt_commute, protect_indoor, keep_as_is',
                      },
                      suggestedTitle: { type: Type.STRING },
                      suggestedTime: { type: Type.STRING },
                      suggestedEnvironment: {
                        type: Type.STRING,
                        description: 'outdoors, mixed_transit, or indoors',
                      },
                      suggestedTransport: {
                        type: Type.STRING,
                        description:
                          'walking, two_wheeler, public_transit, auto_cab, car, or none_indoor',
                      },
                      reason: { type: Type.STRING },
                      timeTradeOff: { type: Type.STRING },
                      exposureComparison: { type: Type.STRING },
                      confidenceLevel: {
                        type: Type.STRING,
                        description: 'high, moderate, or limited',
                      },
                      confidenceReason: { type: Type.STRING },
                      practicalAlternatives: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING },
                      },
                      practicalTip: { type: Type.STRING },
                    },
                    required: [
                      'activityId',
                      'actionType',
                      'suggestedTitle',
                      'suggestedTime',
                      'suggestedEnvironment',
                      'suggestedTransport',
                      'reason',
                      'timeTradeOff',
                      'exposureComparison',
                      'confidenceLevel',
                      'confidenceReason',
                      'practicalAlternatives',
                      'practicalTip',
                    ],
                  },
                },
              },
              required: ['summary', 'suggestions'],
            },
          },
        })
      );

      const rawJson = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawJson) as {
        summary?: string;
        suggestions?: Array<Record<string, unknown>>;
      };

      if (!Array.isArray(parsed.suggestions) || parsed.suggestions.length === 0) {
        res.status(502).json({
          error: 'AI Planner returned an empty schedule. Please retry or use Quick Pattern Plan.',
        });
        return;
      }

      // Server-side guard: never shift a fixed activity time automatically
      const activityById = new Map(validActivities.map((a) => [a.id, a]));
      const sanitizedSuggestions = parsed.suggestions.map((item) => {
        const act = activityById.get(String(item.activityId ?? ''));
        if (act && act.timeConstraint === 'fixed') {
          return {
            ...item,
            suggestedTime: act.timeSlot,
          };
        }
        return item;
      });

      res.json({
        summary:
          parsed.summary ||
          `Schedule evaluated against ${provName} (${safeHourly.length}/24 hourly slots).`,
        suggestions: sanitizedSuggestions,
      });
    } catch (err: unknown) {
      handleGeminiError(err, res);
    }
  }

  app.post('/api/plan-day', handlePlanDay);
  app.post('/api/remix-schedule', handlePlanDay);

  // AI Trade-off Explainer for "Compare My Choices" Simulator
  app.post('/api/explain-tradeoff', async (req, res) => {
    try {
      const {
        city,
        scenarioTitle,
        preference,
        selectedOptionId,
        options,
        followUpQuestion,
      } = req.body as {
        city?: unknown;
        scenarioTitle?: unknown;
        preference?: unknown;
        selectedOptionId?: unknown;
        options?: unknown;
        followUpQuestion?: unknown;
      };

      if (!Array.isArray(options) || options.length === 0 || options.length > 5) {
        res.status(400).json({ error: 'Valid simulator options are required for explanation.' });
        return;
      }

      if (typeof followUpQuestion === 'string' && followUpQuestion.length > 600) {
        res.status(400).json({ error: 'Follow-up question must be 600 characters or fewer.' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to enable AI trade-off explanations.',
        });
        return;
      }

      const formattedOptions = options
        .map((opt) => {
          const o = opt as Record<string, unknown>;
          return `- ${String(o.slotLabel || 'Option')}: "${String(o.title || '').slice(0, 100)}" | Time: ${Number(o.estimatedMinutes || 0)} min at ${String(o.departureTime || '')} | Setting: ${String(o.setting || '')} | Sample Slot NAQI: ${Number(o.sampleSlotAqi || 0)} | Convenience: ${Number(o.convenienceScore || 3)}/5 | Overall Fit: ${Number(o.overallFitScore || 0)}/100`;
        })
        .join('\n');

      const prompt = [
        `Scenario: ${typeof scenarioTitle === 'string' ? scenarioTitle.slice(0, 140) : 'Urban Daily Choice'}`,
        `City (Simulated Demo Pattern): ${typeof city === 'string' ? city.slice(0, 80) : 'Indian City'}`,
        `User Preference Priority: ${typeof preference === 'string' ? preference : 'balanced'}`,
        `Highlighted Option ID: ${typeof selectedOptionId === 'string' ? selectedOptionId : 'opt-a'}`,
        '',
        'Options Being Compared:',
        formattedOptions,
        '',
        typeof followUpQuestion === 'string' && followUpQuestion.trim().length > 0
          ? `User Question: ${followUpQuestion.trim()}`
          : 'Explain the realistic trade-offs among these options in plain Indian urban context. Compare what the user gains vs. gives up with the highlighted option, note why timing/setting matters, and suggest 2 low-effort precautions.',
        '',
        'Rules:',
        '- Explicitly acknowledge these are simulated demo patterns, not live sensor readings or exact personal exposure measurements.',
        '- Do not blindly command one option; explain trade-offs clearly.',
        '- Keep response under 170 words.',
      ].join('\n');

      const response = await runWithRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            systemInstruction:
              'You are BreatheWise AI, an Indian urban pollution trade-off explainer. Be balanced, transparent about sample data limitations, and practical.',
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        })
      );

      const explanation = response.text?.trim();
      if (!explanation) {
        res.status(502).json({ error: 'AI returned an empty explanation. Please try again.' });
        return;
      }

      res.json({ explanation });
    } catch (err: unknown) {
      handleGeminiError(err, res);
    }
  });

  // Context-Aware Conversational BreatheWise AI Assistant with RAG & Multilingual Support
  app.post('/api/assistant/chat', async (req, res) => {
    try {
      const { message, history, context, language } = req.body as {
        message?: unknown;
        history?: unknown;
        context?: AirQualityContextPayload;
        language?: unknown;
      };

      if (typeof message !== 'string' || message.trim().length === 0) {
        res.status(400).json({ error: 'Please enter a question about air quality or your day.' });
        return;
      }

      if (message.trim().length > 1500) {
        res.status(400).json({ error: 'Question is too long. Please keep it under 1,500 characters.' });
        return;
      }

      const langCode = typeof language === 'string' && LANGUAGE_NAMES[language] ? language : 'en';

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to enable BreatheWise AI Assistant.',
        });
        return;
      }

      // RAG Retrieval from authoritative environmental knowledge base (CPCB, WHO, MoEFCC, ICMR)
      const retrieval = retrieveRelevantKnowledge(message.trim(), 3);
      const knowledgeBlock =
        retrieval.matchedDocuments.length > 0
          ? `\n\nAUTHORITATIVE ENVIRONMENTAL KNOWLEDGE SOURCES (RAG Grounding):\n` +
            retrieval.matchedDocuments
              .map(
                (doc, idx) =>
                  `[Source ${idx + 1}] "${doc.title}" (${doc.organization}, ${doc.sourceYear}):\n${doc.fullExcerpt}\nOfficial Reference: ${doc.officialReference}`
              )
              .join('\n\n') +
            `\nWhen addressing air standards, health limits, or mitigation, ground your answer in these verified sources and cite the organization (CPCB, WHO, MoEFCC, or ICMR).`
          : '';

      const safeHistory: ChatTurn[] = Array.isArray(history)
        ? history
            .filter(
              (item): item is ChatTurn =>
                Boolean(item) &&
                typeof item === 'object' &&
                ((item as ChatTurn).role === 'user' || (item as ChatTurn).role === 'assistant') &&
                typeof (item as ChatTurn).content === 'string' &&
                (item as ChatTurn).content.trim().length > 0
            )
            .slice(-10)
            .map((item) => ({
              role: item.role,
              content: item.content.slice(0, 2000),
            }))
        : [];

      const contents = [
        ...safeHistory.map((turn) => ({
          role: turn.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: turn.content }],
        })),
        {
          role: 'user',
          parts: [{ text: message.trim() }],
        },
      ];

      const response = await runWithRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents,
          config: {
            systemInstruction: buildSystemInstruction(context, langCode, knowledgeBlock),
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                reply: {
                  type: Type.STRING,
                  description:
                    'Helpful, clear markdown/plain-text answer grounded in the active Indian city context, CPCB NAQI rules, and retrieved knowledge sources.',
                },
                followUps: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: '2 or 3 short contextual follow-up questions the user can click next.',
                },
              },
              required: ['reply', 'followUps'],
            },
          },
        })
      );

      const rawText = response.text?.trim() ?? '';
      if (!rawText) {
        res.status(502).json({ error: 'Assistant returned an empty response. Please try again.' });
        return;
      }

      try {
        const parsed = JSON.parse(rawText) as { reply?: string; followUps?: unknown };
        const reply = typeof parsed.reply === 'string' && parsed.reply.trim() ? parsed.reply.trim() : rawText;
        const followUps = Array.isArray(parsed.followUps)
          ? parsed.followUps.filter((f): f is string => typeof f === 'string' && f.trim().length > 0).slice(0, 3)
          : [];
        res.json({
          reply,
          followUps,
          sources: retrieval.topSources,
          language: langCode,
        });
      } catch {
        res.json({
          reply: rawText,
          followUps: [],
          sources: retrieval.topSources,
          language: langCode,
        });
      }
    } catch (err: unknown) {
      handleGeminiError(err, res);
    }
  });

  // Module 1: AI Multi-City Comparison Insights
  app.post('/api/compare-insights', async (req, res) => {
    try {
      const { cities, periodLabel, compatibilityNote } = req.body as {
        cities?: unknown;
        periodLabel?: unknown;
        compatibilityNote?: unknown;
      };

      if (!Array.isArray(cities) || cities.length < 2 || cities.length > 4) {
        res.status(400).json({
          error: 'Select between 2 and 4 cities with valid data to generate comparison insights.',
        });
        return;
      }

      const safeCities = cities
        .filter((c): c is Record<string, unknown> => Boolean(c) && typeof c === 'object')
        .map((c) => ({
          city: String(c.city || 'City').slice(0, 60),
          aqi: typeof c.aqi === 'number' && Number.isFinite(c.aqi) ? c.aqi : null,
          category: String(c.category || 'Unknown').slice(0, 40),
          dominantPollutant: String(c.dominantPollutant || 'Unavailable').slice(0, 24),
          pm25: typeof c.pm25 === 'number' && Number.isFinite(c.pm25) ? c.pm25 : null,
          pm10: typeof c.pm10 === 'number' && Number.isFinite(c.pm10) ? c.pm10 : null,
          tempC: typeof c.tempC === 'number' && Number.isFinite(c.tempC) ? c.tempC : null,
          humidityPct:
            typeof c.humidityPct === 'number' && Number.isFinite(c.humidityPct)
              ? c.humidityPct
              : null,
          status: String(c.status || 'simulated_demo').slice(0, 32),
          providerName: String(c.providerName || 'Unknown Source').slice(0, 100),
          observedAt: String(c.observedAt || 'Unknown Time').slice(0, 60),
          hourlyMin:
            typeof c.hourlyMin === 'number' && Number.isFinite(c.hourlyMin) ? c.hourlyMin : null,
          hourlyMax:
            typeof c.hourlyMax === 'number' && Number.isFinite(c.hourlyMax) ? c.hourlyMax : null,
        }));

      if (safeCities.length < 2) {
        res.status(400).json({ error: 'At least 2 valid city snapshots are required.' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }

      const cityLines = safeCities
        .map(
          (c) =>
            `- ${c.city}: NAQI=${c.aqi ?? 'Unavailable'} (${c.category}) | Dominant=${c.dominantPollutant} | PM2.5=${c.pm25 ?? 'N/A'} µg/m³ | PM10=${c.pm10 ?? 'N/A'} µg/m³ | Weather=${c.tempC !== null ? `${c.tempC}°C` : 'N/A'}, ${c.humidityPct !== null ? `${c.humidityPct}% RH` : 'N/A'} | Hourly Range=${c.hourlyMin ?? 'N/A'}-${c.hourlyMax ?? 'N/A'} | Status=${c.status} | Source=${c.providerName} (${c.observedAt})`
        )
        .join('\n');

      const prompt = [
        `Comparison Period: ${typeof periodLabel === 'string' ? periodLabel.slice(0, 80) : 'Active Comparison'}`,
        `Compatibility Note: ${typeof compatibilityNote === 'string' ? compatibilityNote.slice(0, 220) : 'Evaluate strictly by each city status.'}`,
        'City Observations:',
        cityLines,
        '',
        'Instructions:',
        '- ONLY cite exact numbers, city names, statuses, and timestamps supplied above. NEVER invent missing values.',
        '- Clearly state if any city uses simulated demo data vs verified live/historical model data; never label simulated comparisons as real-world rankings.',
        '- Distinguish verified numeric differences from *possible* urban environmental context (traffic, coastal breeze, winter inversion, dust).',
        '- Do not guarantee safety or make medical diagnoses.',
      ].join('\n');

      const response = await runWithRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            systemInstruction:
              'You are BreatheWise AI City Comparison Analyst. Output strictly valid JSON matching the schema.',
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                summary: { type: Type.STRING },
                lowestCityNote: { type: Type.STRING },
                pollutantDifferences: { type: Type.STRING },
                hourlyComparison: { type: Type.STRING },
                environmentalContext: { type: Type.STRING },
                limitations: { type: Type.STRING },
              },
              required: [
                'summary',
                'lowestCityNote',
                'pollutantDifferences',
                'hourlyComparison',
                'environmentalContext',
                'limitations',
              ],
            },
          },
        })
      );

      const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
      res.json({
        summary: String(parsed.summary || 'Comparison generated from supplied city data.'),
        lowestCityNote: String(parsed.lowestCityNote || ''),
        pollutantDifferences: String(parsed.pollutantDifferences || ''),
        hourlyComparison: String(parsed.hourlyComparison || ''),
        environmentalContext: String(parsed.environmentalContext || ''),
        limitations: String(parsed.limitations || ''),
      });
    } catch (err: unknown) {
      handleGeminiError(err, res);
    }
  });

  // Module 2: AI Explanation for Deterministic AQI Trend Predictions
  app.post('/api/prediction-explain', async (req, res) => {
    try {
      const body = req.body as Record<string, unknown>;
      if (
        !body ||
        typeof body.cityLabel !== 'string' ||
        typeof body.currentObservedAqi !== 'number' ||
        !Number.isFinite(body.currentObservedAqi) ||
        typeof body.predictedPeakAqi !== 'number' ||
        !Number.isFinite(body.predictedPeakAqi)
      ) {
        res.status(400).json({
          error: 'Valid deterministic prediction metrics are required before requesting AI explanation.',
        });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }

      const drivers = Array.isArray(body.variableContributions)
        ? body.variableContributions.slice(0, 8).map((v) => `- ${String(v).slice(0, 140)}`).join('\n')
        : '';
      const limits = Array.isArray(body.limitations)
        ? body.limitations.slice(0, 6).map((v) => `- ${String(v).slice(0, 160)}`).join('\n')
        : '';

      const prompt = [
        `City: ${String(body.cityLabel).slice(0, 80)}`,
        `Data Source Status: ${String(body.dataSourceStatus || 'unknown')} | Source: ${String(body.dataSourceLabel || '').slice(0, 100)}`,
        `Model Type: ${String(body.modelType || 'Statistical Baseline').slice(0, 100)}`,
        `Horizon: +${Number(body.horizonHours || 12)} hours | Trend Direction: ${String(body.trendDirection || 'relatively_stable')}`,
        `Current Observed NAQI: ${body.currentObservedAqi} | Next Hour: ${Number(body.predictedNextAqi ?? body.currentObservedAqi)} | Projected Range: ${Number(body.predictedLowAqi ?? body.currentObservedAqi)}-${body.predictedPeakAqi} (±${Number(body.uncertaintyHalfWidth ?? 15)} NAQI)`,
        `Valid Observations Used: ${Number(body.validObservationCount ?? 0)} | Missing/Skipped: ${Number(body.missingObservationCount ?? 0)}`,
        drivers ? `Model Input Variables:\n${drivers}` : '',
        limits ? `Stated Limitations:\n${limits}` : '',
        '',
        'Instructions:',
        '- Explain WHY the predicted trend increases, decreases, or stays relatively stable using ONLY the variables above.',
        '- NEVER invent new numbers, percentages, or replace the supplied prediction figures.',
        '- Clearly state whether this relies on verified observations vs simulated demo curves, and never guarantee safety.',
      ]
        .filter(Boolean)
        .join('\n');

      const response = await runWithRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            systemInstruction:
              'You explain statistical air quality forecasts honestly in plain language. Output valid JSON matching the schema.',
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                trendExplanation: { type: Type.STRING },
                influencingVariables: { type: Type.STRING },
                reliabilityAssessment: { type: Type.STRING },
                limitationsNote: { type: Type.STRING },
              },
              required: [
                'trendExplanation',
                'influencingVariables',
                'reliabilityAssessment',
                'limitationsNote',
              ],
            },
          },
        })
      );

      const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
      res.json({
        trendExplanation: String(parsed.trendExplanation || ''),
        influencingVariables: String(parsed.influencingVariables || ''),
        reliabilityAssessment: String(parsed.reliabilityAssessment || ''),
        limitationsNote: String(parsed.limitationsNote || ''),
      });
    } catch (err: unknown) {
      handleGeminiError(err, res);
    }
  });

  // Module 4: AI Explanation for Smart AQI Alerts
  app.post('/api/alert-explain', async (req, res) => {
    try {
      const body = req.body as Record<string, unknown>;
      if (!body || typeof body.title !== 'string' || typeof body.triggerMetricLabel !== 'string') {
        res.status(400).json({ error: 'Valid alert payload is required for explanation.' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }

      const prompt = [
        `City: ${String(body.cityName || 'City').slice(0, 60)}`,
        `Alert Title: ${String(body.title).slice(0, 120)}`,
        `Trigger Metric: ${String(body.triggerMetricLabel).slice(0, 80)}`,
        `Basis: ${body.sourceBasis === 'predicted' ? 'Statistical Forecast (Predicted)' : 'Active Reading (Observed)'}`,
        `Simulated Preview Flag: ${Boolean(body.isSimulatedPreview)}`,
        `Data Source: ${String(body.dataSource || '').slice(0, 100)} (${String(body.timestampDisplay || '')})`,
        `Details: ${String(body.message || '').slice(0, 240)}`,
        '',
        'Explain in under 120 words: (1) why this alert triggered, (2) which reading caused it, (3) whether it is observed or predicted, and (4) 2 practical non-medical precautions. Do not invent readings or give medical diagnoses.',
      ].join('\n');

      const response = await runWithRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            systemInstruction:
              'You are BreatheWise AI Alert Explainer. Be concise, accurate, and avoid medical claims.',
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        })
      );

      const explanation = response.text?.trim();
      if (!explanation) {
        res.status(502).json({ error: 'AI returned an empty alert explanation.' });
        return;
      }
      res.json({ explanation });
    } catch (err: unknown) {
      handleGeminiError(err, res);
    }
  });

  // Safe JSON parse & unhandled error handlers (never leak stack traces)
  app.use((err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({ error: 'Malformed JSON payload.' });
      return;
    }
    next(err);
  });

  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('[BreatheWise Server] Unhandled route error:', err instanceof Error ? err.message : 'Unknown error');
    if (!res.headersSent) {
      res.status(500).json({ error: 'An internal server error occurred. Please try again.' });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BreatheWise AI server running at http://localhost:${PORT}`);
  });
}

startServer();
