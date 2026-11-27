import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Bell, FileText, GitCompareArrows, Loader2, MapPin, TrendingUp } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SimulatorTopBar, WorkspaceTab } from './components/SimulatorTopBar';
import { AirQualityDashboard } from './components/AirQualityDashboard';
import { CustomScenarioModal } from './components/CustomScenarioModal';
import { BreatheWiseAssistantDrawer } from './components/BreatheWiseAssistantDrawer';
import {
  DEMO_LOCATIONS,
  POLLUTANT_METADATA,
  applyScenarioToLocation,
  getAqiCategory,
  getDefaultActivitiesForCity,
} from './data/demoAirQualityData';
import { PRESET_SCENARIOS, evaluateScenarioOptions } from './data/simulatorScenarios';
import {
  ComparisonCitySnapshot,
  DataModeId,
  DataProvenance,
  LiveAirQualityPayload,
  PollutantKey,
  PollutantReading,
  PollutionPredictionResult,
  ScenarioId,
  ScheduleActivity,
  UrbanLocationDemo,
  WeatherSnapshot,
} from './types/airQuality';
import { PreferencePriority, TradeOffScenario } from './types/simulator';
import { CPCB_POLLUTANT_SPECS } from './utils/cpcbAqi';

import { LandingPage } from './components/LandingPage';
import { OnboardingModal } from './components/OnboardingModal';
import { UserPreferencesCenter, loadUserPreferences, UserPreferences } from './components/UserPreferencesCenter';
import { LanguageCode, getStoredLanguage } from './utils/translations';

const IndiaMapPicker = lazy(() =>
  import('./components/IndiaMapPicker').then((m) => ({ default: m.IndiaMapPicker }))
);
const AiDailyPlanner = lazy(() =>
  import('./components/AiDailyPlanner').then((m) => ({ default: m.AiDailyPlanner }))
);
const CompareChoicesSimulator = lazy(() =>
  import('./components/CompareChoicesSimulator').then((m) => ({
    default: m.CompareChoicesSimulator,
  }))
);
const UnderstandYourAir = lazy(() =>
  import('./components/UnderstandYourAir').then((m) => ({ default: m.UnderstandYourAir }))
);
const CityComparisonDashboard = lazy(() =>
  import('./components/CityComparisonDashboard').then((m) => ({
    default: m.CityComparisonDashboard,
  }))
);
const AqiTrendIntelligence = lazy(() =>
  import('./components/AqiTrendIntelligence').then((m) => ({
    default: m.AqiTrendIntelligence,
  }))
);
const ReportsAnalyticsCenter = lazy(() =>
  import('./components/ReportsAnalyticsCenter').then((m) => ({
    default: m.ReportsAnalyticsCenter,
  }))
);
const SmartAlertsCenter = lazy(() =>
  import('./components/SmartAlertsCenter').then((m) => ({ default: m.SmartAlertsCenter }))
);

function ViewLoadingFallback() {
  return (
    <div className="bw-glass-card flex min-h-[240px] items-center justify-center rounded-2xl border border-slate-800 p-8 text-xs text-slate-300">
      <Loader2 className="mr-2 h-4 w-4 animate-spin text-cyan-400" aria-hidden="true" />
      <span>Loading workspace module...</span>
    </div>
  );
}

function sanitizeMapsKey(raw?: string | null): string | null {
  const val = (raw ?? '').trim();
  if (!val || val === 'MY_GOOGLE_MAPS_API_KEY' || val === 'YOUR_API_KEY') {
    return null;
  }
  return val;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('landing');
  const [selectedCity, setSelectedCity] = useState<UrbanLocationDemo>(() => {
    const prefs = loadUserPreferences();
    return DEMO_LOCATIONS.find((c) => c.id === prefs.cityId) || DEMO_LOCATIONS[0];
  });
  const [dataMode, setDataMode] = useState<DataModeId>('verified_live');
  const [scenarioConditionId, setScenarioConditionId] = useState<ScenarioId>('baseline');
  const [plannerActivities, setPlannerActivities] = useState<ScheduleActivity[]>(() =>
    getDefaultActivitiesForCity()
  );

  const [customScenarios, setCustomScenarios] = useState<TradeOffScenario[]>([]);
  const [activeScenarioId, setActiveScenarioId] = useState<string>(PRESET_SCENARIOS[0].id);
  const [simulatorPreference, setSimulatorPreference] =
    useState<PreferencePriority>('balanced');

  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [aiTradeoffPanelOpen, setAiTradeoffPanelOpen] = useState(false);
  const [assistantDrawerOpen, setAssistantDrawerOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const [currentLanguage, setCurrentLanguage] = useState<LanguageCode>(() => getStoredLanguage());

  const [liveSensorConnected, setLiveSensorConnected] = useState(false);
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  // Shared cross-module state for Reports & Alerts
  const [comparisonSnapshots, setComparisonSnapshots] = useState<ComparisonCitySnapshot[]>([]);
  const [activePrediction, setActivePrediction] = useState<PollutionPredictionResult | null>(null);
  const [unreadAlertCount, setUnreadAlertCount] = useState<number>(0);

  // Verified Live / Historical API State
  const [livePayload, setLivePayload] = useState<LiveAirQualityPayload | null>(null);
  const [aqLoading, setAqLoading] = useState<boolean>(false);
  const [aqError, setAqError] = useState<string | null>(null);
  const aqAbortRef = useRef<AbortController | null>(null);

  const envViteMapsKey = sanitizeMapsKey(import.meta.env.VITE_GOOGLE_MAPS_API_KEY);
  const [mapsApiKey, setMapsApiKey] = useState<string | null>(envViteMapsKey);
  const [mapsConfigLoading, setMapsConfigLoading] = useState<boolean>(!envViteMapsKey);

  useEffect(() => {
    const handleQuotaExceeded = () => {
      setQuotaExceeded(true);
    };
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => {
      window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/health', { signal: AbortSignal.timeout(5000) })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { liveSensorFeedConnected?: boolean } | null) => {
        if (!cancelled && data) {
          setLiveSensorConnected(Boolean(data.liveSensorFeedConnected));
        }
      })
      .catch(() => {
        if (!cancelled) setLiveSensorConnected(false);
      });

    if (!envViteMapsKey) {
      fetch('/api/maps-config', { signal: AbortSignal.timeout(5000) })
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { configured?: boolean; apiKey?: string | null } | null) => {
          if (!cancelled) {
            setMapsApiKey(sanitizeMapsKey(data?.apiKey));
            setMapsConfigLoading(false);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setMapsApiKey(null);
            setMapsConfigLoading(false);
          }
        });
    }

    return () => {
      cancelled = true;
    };
  }, [envViteMapsKey]);

  const fetchVerifiedAirQuality = useCallback(
    async (city: UrbanLocationDemo, mode: DataModeId, refresh = false) => {
      if (mode === 'simulated_demo') {
        aqAbortRef.current?.abort();
        setLivePayload(null);
        setAqError(null);
        setAqLoading(false);
        return;
      }

      aqAbortRef.current?.abort();
      const controller = new AbortController();
      aqAbortRef.current = controller;
      const timeoutId = window.setTimeout(() => controller.abort(), 11000);

      setAqLoading(true);
      setAqError(null);

      try {
        const apiMode = mode === 'verified_historical' ? 'historical' : 'live';
        const qs = new URLSearchParams({
          lat: String(city.lat),
          lng: String(city.lng),
          city: city.city,
          mode: apiMode,
        });
        if (refresh) qs.set('refresh', 'true');

        const res = await fetch(`/api/air-quality?${qs.toString()}`, {
          signal: controller.signal,
        });
        const body = (await res.json()) as LiveAirQualityPayload & { error?: string };

        if (!res.ok || !body || typeof body.aqi !== 'number' || !body.provenance) {
          throw new Error(
            body?.error || `Air quality service unavailable (HTTP ${res.status}).`
          );
        }

        setLivePayload(body);
        setLiveSensorConnected(true);
        setAqError(null);
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          if (aqAbortRef.current === controller) {
            setAqError('Air quality feed request timed out; showing clearly labeled demo fallback.');
          }
          return;
        }
        const msg =
          err instanceof Error
            ? err.message
            : 'Unable to reach verified air quality provider.';
        setLivePayload(null);
        setAqError(msg);
      } finally {
        window.clearTimeout(timeoutId);
        if (aqAbortRef.current === controller) {
          setAqLoading(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    fetchVerifiedAirQuality(selectedCity, dataMode, false);
    return () => {
      aqAbortRef.current?.abort();
    };
  }, [selectedCity, dataMode, fetchVerifiedAirQuality]);

  const demoTelemetry = useMemo(
    () => applyScenarioToLocation(selectedCity, scenarioConditionId),
    [selectedCity, scenarioConditionId]
  );

  const isVerifiedActive =
    dataMode !== 'simulated_demo' &&
    livePayload !== null &&
    Math.abs(livePayload.location.lat - selectedCity.lat) < 0.01 &&
    Math.abs(livePayload.location.lng - selectedCity.lng) < 0.01;

  const activePollutants: PollutantReading[] = useMemo(() => {
    if (!isVerifiedActive || !livePayload) {
      return demoTelemetry.pollutants;
    }

    const list: PollutantReading[] = [];
    for (const key of Object.keys(POLLUTANT_METADATA) as PollutantKey[]) {
      const val = livePayload.pollutants[key];
      const sub = livePayload.subIndices[key];
      if (typeof val !== 'number' || !Number.isFinite(val) || typeof sub !== 'number') {
        continue;
      }
      const meta = POLLUTANT_METADATA[key];
      list.push({
        key,
        ...meta,
        cpcbLimit: CPCB_POLLUTANT_SPECS[key].cpcbStandard24hOr8h,
        whoGuideline: CPCB_POLLUTANT_SPECS[key].whoGuideline,
        value: val,
        subIndexAqi: sub,
      });
    }
    return list;
  }, [isVerifiedActive, livePayload, demoTelemetry.pollutants]);

  const activeAqi = isVerifiedActive && livePayload ? livePayload.aqi : demoTelemetry.aqi;
  const activeDominantPollutant =
    isVerifiedActive && livePayload
      ? livePayload.dominantPollutant
      : demoTelemetry.dominantPollutant;
  const activeHourlyTrend =
    isVerifiedActive && livePayload && livePayload.hourlyTrend.length > 0
      ? livePayload.hourlyTrend
      : demoTelemetry.hourlyTrend;
  const activeWeeklyTrend =
    isVerifiedActive && livePayload && livePayload.weeklyTrend.length > 0
      ? livePayload.weeklyTrend
      : demoTelemetry.weeklyForecast;
  const activeWeather: WeatherSnapshot =
    isVerifiedActive && livePayload?.weather ? livePayload.weather : selectedCity.weather;
  const activeWeatherSource: string | null =
    isVerifiedActive && livePayload?.weatherSource ? livePayload.weatherSource : null;

  const lastUpdatedLabel = useMemo(
    () =>
      new Date().toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    [selectedCity.id, scenarioConditionId, dataMode, livePayload?.provenance.observedAtIso]
  );

  const activeProvenance: DataProvenance = useMemo(() => {
    if (isVerifiedActive && livePayload) {
      return livePayload.provenance;
    }

    const isFallback = dataMode !== 'simulated_demo' && Boolean(aqError);
    return {
      status: isFallback ? 'fallback_demo' : 'simulated_demo',
      providerName: isFallback
        ? 'BreatheWise Simulated Demo Dataset (Automatic Fallback)'
        : 'BreatheWise Simulated Indian Urban Dataset',
      providerType: 'simulated_demo',
      attribution:
        'Illustrative Indian urban diurnal patterns evaluated with official CPCB NAQI breakpoint formulas — not live monitoring telemetry.',
      observedAtIso: new Date().toISOString(),
      observedAtDisplay: `Demo snapshot (${lastUpdatedLabel})`,
      locationLabel: `${selectedCity.city} — ${selectedCity.district}`,
      coordinatesLabel: selectedCity.coordinatesLabel,
      averagingNote: `Scenario preset: ${demoTelemetry.scenario.label}. Calculated with official CPCB NAQI breakpoints without mixing live data.`,
      limitations:
        'Simulated demonstration figures illustrate urban peak/afternoon patterns and should not be treated as real-time official measurements.',
      validPollutantCount: demoTelemetry.pollutants.length,
      isCpcbSufficient: true,
      fallbackReason: isFallback ? aqError : null,
      cacheHit: false,
    };
  }, [
    isVerifiedActive,
    livePayload,
    dataMode,
    aqError,
    lastUpdatedLabel,
    selectedCity.city,
    selectedCity.district,
    selectedCity.coordinatesLabel,
    demoTelemetry.scenario.label,
    demoTelemetry.pollutants.length,
  ]);

  const activeScenarioLabel = useMemo(() => {
    if (isVerifiedActive && livePayload) {
      return livePayload.provenance.status === 'historical_verified'
        ? 'Verified Past-7-Day CAMS Archive'
        : 'Verified Live CAMS Model Feed';
    }
    if (activeProvenance.status === 'fallback_demo') {
      return `${demoTelemetry.scenario.label} (Auto Fallback)`;
    }
    return demoTelemetry.scenario.label;
  }, [isVerifiedActive, livePayload, activeProvenance.status, demoTelemetry.scenario.label]);

  const simulatorSummary = useMemo(() => {
    const all = [...PRESET_SCENARIOS, ...customScenarios];
    const active = all.find((s) => s.id === activeScenarioId) ?? all[0];
    const evaluated = evaluateScenarioOptions(
      active.options,
      activeHourlyTrend,
      simulatorPreference
    );
    const top = [...evaluated].sort((a, b) => b.overallFitScore - a.overallFitScore)[0];
    return {
      scenarioTitle: active.title,
      preference: simulatorPreference,
      topOptionTitle: top?.title ?? '',
      topOptionAqi: top?.sampleSlotAqi ?? activeAqi,
    };
  }, [customScenarios, activeScenarioId, activeHourlyTrend, activeAqi, simulatorPreference]);

  const handleSelectCondition = (condId: ScenarioId) => {
    setScenarioConditionId(condId);
    if (dataMode !== 'simulated_demo') {
      setDataMode('simulated_demo');
    }
  };

  const handleCreateCustomScenario = (newScenario: TradeOffScenario) => {
    setCustomScenarios((prev) => [...prev, newScenario]);
    setActiveScenarioId(newScenario.id);
    setActiveTab('simulator');
  };

  const handleSelectTab = (tab: WorkspaceTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cityCategory = getAqiCategory(activeAqi);

  const statusPrefix =
    activeProvenance.status === 'live_verified'
      ? 'Live Verified CPCB NAQI'
      : activeProvenance.status === 'historical_verified'
      ? 'Historical Verified CPCB NAQI'
      : activeProvenance.status === 'fallback_demo'
      ? 'Demo Fallback NAQI'
      : 'Simulated CPCB NAQI';

  return (
    <ErrorBoundary>
      <div className="bw-canvas-gradient min-h-screen text-slate-100">
        {quotaExceeded && (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
            <span>
              Google Maps Platform quota reached. If you are the app owner, visit{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold text-amber-950 hover:text-amber-800"
              >
                maps developer site
              </a>{' '}
              for instructions to update your account.
            </span>
          </div>
        )}

        <SimulatorTopBar
          activeTab={activeTab}
          onSelectTab={handleSelectTab}
          onOpenAssistant={() => setAssistantDrawerOpen(true)}
          onOpenPreferences={() => setPreferencesOpen(true)}
          onOpenOnboarding={() => setOnboardingOpen(true)}
          currentLanguage={currentLanguage}
          onLanguageChange={setCurrentLanguage}
        />

        {activeTab === 'landing' ? (
          <LandingPage
            onExploreDashboard={() => handleSelectTab('overview')}
            onStartOnboarding={() => setOnboardingOpen(true)}
            onOpenPreferences={() => setPreferencesOpen(true)}
            onSelectTab={handleSelectTab}
            onSelectCity={setSelectedCity}
          />
        ) : (
          <>
            {/* Active City Context Strip + Intelligence Module Switcher */}
            <div className="border-b border-slate-800/70 bg-[#080d16]/85">
              <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs sm:px-6 lg:px-8">
                <div className="flex flex-wrap items-center gap-2">
                  <MapPin className="h-3.5 w-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
                  <span className="font-semibold text-white">
                    {selectedCity.city} — {selectedCity.district}
                  </span>
                  <span className="text-slate-500">·</span>
                  <span className={`font-mono font-bold tabular-nums ${cityCategory.textClass}`}>
                    {statusPrefix} {activeAqi} ({cityCategory.shortLabel})
                  </span>
                  <span className="text-slate-500">·</span>
                  <span className="font-mono text-slate-400">
                    Dominant {activeDominantPollutant}
                  </span>
                </div>

                <div className="flex items-center gap-3 text-[11px] text-slate-400">
                  <span>{activeProvenance.observedAtDisplay}</span>
                  <button
                    type="button"
                    onClick={() => handleSelectTab('map')}
                    className="font-semibold text-cyan-300 hover:text-cyan-200 underline cursor-pointer"
                  >
                    Change Location
                  </button>
                </div>
              </div>

              {/* Non-sticky Intelligence Modules Switcher */}
              <div className="border-t border-slate-800/60 bg-[#060a11]/90">
                <div className="mx-auto flex max-w-7xl items-center gap-2 overflow-x-auto px-4 py-2 text-xs sm:px-6 lg:px-8">
                  <span className="text-[11px] font-medium text-slate-500 whitespace-nowrap shrink-0 mr-1">
                    Intelligence Suite:
                  </span>
                  <button
                    type="button"
                    onClick={() => handleSelectTab('compare')}
                    className={`inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg px-3 py-1 font-medium cursor-pointer ${
                      activeTab === 'compare'
                        ? 'bg-cyan-500/20 border border-cyan-400/45 text-cyan-200'
                        : 'border border-slate-800 bg-slate-900/70 text-slate-300 hover:text-white'
                    }`}
                  >
                    <GitCompareArrows className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Multi-City Comparison</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectTab('trends')}
                    className={`inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg px-3 py-1 font-medium cursor-pointer ${
                      activeTab === 'trends'
                        ? 'bg-emerald-500/20 border border-emerald-400/45 text-emerald-200'
                        : 'border border-slate-800 bg-slate-900/70 text-slate-300 hover:text-white'
                    }`}
                  >
                    <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>AQI Trend Intelligence</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectTab('reports')}
                    className={`inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg px-3 py-1 font-medium cursor-pointer ${
                      activeTab === 'reports'
                        ? 'bg-emerald-500/20 border border-emerald-400/45 text-emerald-200'
                        : 'border border-slate-800 bg-slate-900/70 text-slate-300 hover:text-white'
                    }`}
                  >
                    <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Reports &amp; Analytics</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectTab('alerts')}
                    className={`inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg px-3 py-1 font-medium cursor-pointer ${
                      activeTab === 'alerts'
                        ? 'bg-cyan-500/20 border border-cyan-400/45 text-cyan-200'
                        : 'border border-slate-800 bg-slate-900/70 text-slate-300 hover:text-white'
                    }`}
                  >
                    <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      Air Quality Alerts{unreadAlertCount > 0 ? ` (${unreadAlertCount})` : ''}
                    </span>
                  </button>
                </div>
              </div>
            </div>

            <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          >
            {activeTab === 'overview' && (
              <AirQualityDashboard
                selectedCity={selectedCity}
                dataMode={dataMode}
                onChangeDataMode={setDataMode}
                scenarioConditionId={scenarioConditionId}
                onSelectCondition={handleSelectCondition}
                onSelectCity={setSelectedCity}
                aqi={activeAqi}
                dominantPollutant={activeDominantPollutant}
                pollutants={activePollutants}
                hourlyTrend={activeHourlyTrend}
                weeklyForecast={activeWeeklyTrend}
                weather={activeWeather}
                weatherSource={activeWeatherSource}
                provenance={activeProvenance}
                aqLoading={aqLoading}
                aqError={aqError}
                onRefreshLive={() => fetchVerifiedAirQuality(selectedCity, dataMode, true)}
                lastUpdatedLabel={lastUpdatedLabel}
                onNavigateTab={handleSelectTab}
              />
            )}

            <ErrorBoundary>
              <Suspense fallback={<ViewLoadingFallback />}>
                {activeTab === 'compare' && (
                  <CityComparisonDashboard
                    initialCityId={selectedCity.id}
                    onSyncComparisonSnapshots={setComparisonSnapshots}
                  />
                )}

                {activeTab === 'trends' && (
                  <AqiTrendIntelligence
                    selectedCity={selectedCity}
                    hourlyTrend={activeHourlyTrend}
                    pollutants={activePollutants}
                    weather={activeWeather}
                    provenance={activeProvenance}
                    onSyncPrediction={setActivePrediction}
                  />
                )}

                {activeTab === 'reports' && (
                  <ReportsAnalyticsCenter
                    selectedCity={selectedCity}
                    dataMode={dataMode}
                    aqi={activeAqi}
                    dominantPollutant={activeDominantPollutant}
                    pollutants={activePollutants}
                    hourlyTrend={activeHourlyTrend}
                    weeklyForecast={activeWeeklyTrend}
                    weather={activeWeather}
                    provenance={activeProvenance}
                    comparisonCities={comparisonSnapshots}
                    plannerActivities={plannerActivities}
                    simulatorSummary={simulatorSummary}
                    activePrediction={activePrediction}
                  />
                )}

                {activeTab === 'alerts' && (
                  <SmartAlertsCenter
                    selectedCity={selectedCity}
                    currentAqi={activeAqi}
                    pollutants={activePollutants}
                    hourlyTrend={activeHourlyTrend}
                    provenance={activeProvenance}
                    prediction={activePrediction}
                    onAlertCountChange={setUnreadAlertCount}
                  />
                )}

                {activeTab === 'map' && (
                  <IndiaMapPicker
                    apiKey={mapsApiKey}
                    configLoading={mapsConfigLoading}
                    selectedCity={selectedCity}
                    cityAqi={activeAqi}
                    onSelectCity={setSelectedCity}
                  />
                )}

                {activeTab === 'planner' && (
                  <AiDailyPlanner
                    selectedCity={selectedCity}
                    dominantPollutant={activeDominantPollutant}
                    scenarioLabel={activeScenarioLabel}
                    hourlyTrend={activeHourlyTrend}
                    provenance={activeProvenance}
                    activities={plannerActivities}
                    onChangeActivities={setPlannerActivities}
                  />
                )}

                {activeTab === 'simulator' && (
                  <CompareChoicesSimulator
                    selectedCity={selectedCity}
                    scenarioConditionId={scenarioConditionId}
                    cityAqi={activeAqi}
                    hourlyTrend={activeHourlyTrend}
                    liveSensorConnected={liveSensorConnected}
                    provenance={activeProvenance}
                    onSelectCity={setSelectedCity}
                    onSelectCondition={handleSelectCondition}
                    onOpenCustomModal={() => setCustomModalOpen(true)}
                    customScenarios={customScenarios}
                    activeScenarioId={activeScenarioId}
                    onSelectScenarioId={setActiveScenarioId}
                    preference={simulatorPreference}
                    onChangePreference={setSimulatorPreference}
                    aiDrawerOpen={aiTradeoffPanelOpen}
                    onToggleAiDrawer={setAiTradeoffPanelOpen}
                  />
                )}

                {activeTab === 'understand' && <UnderstandYourAir />}
              </Suspense>
            </ErrorBoundary>
          </motion.div>
        </main>
          </>
        )}

        <CustomScenarioModal
          isOpen={customModalOpen}
          defaultCityId={selectedCity.id}
          onClose={() => setCustomModalOpen(false)}
          onCreateScenario={handleCreateCustomScenario}
        />

        <BreatheWiseAssistantDrawer
          isOpen={assistantDrawerOpen}
          onClose={() => setAssistantDrawerOpen(false)}
          selectedCity={selectedCity}
          cityAqi={activeAqi}
          dominantPollutant={activeDominantPollutant}
          scenarioLabel={activeScenarioLabel}
          dataMode={dataMode}
          provenance={activeProvenance}
          weather={activeWeather}
          pollutants={activePollutants}
          hourlyTrend={activeHourlyTrend}
          plannerActivities={plannerActivities}
          simulatorContext={simulatorSummary}
        />

        <OnboardingModal
          isOpen={onboardingOpen}
          onClose={() => setOnboardingOpen(false)}
          onComplete={() => setOnboardingOpen(false)}
        />

        <UserPreferencesCenter
          isOpen={preferencesOpen}
          onClose={() => setPreferencesOpen(false)}
          onSave={(p) => {
            const found = DEMO_LOCATIONS.find((c) => c.id === p.cityId);
            if (found) setSelectedCity(found);
            if (p.language) setCurrentLanguage(p.language);
          }}
          currentCityId={selectedCity.id}
        />

        <footer className="mt-12 border-t border-slate-800/80 bg-[#05080f]/95">
          <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-6 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
            <p>
              BreatheWise AI — &ldquo;Plan Your Day, Not Just Your AQI.&rdquo; ·{' '}
              {isVerifiedActive
                ? 'Air-quality feeds powered by Open-Meteo / Copernicus CAMS (CC BY 4.0) & CPCB NAQI breakpoints (not official CPCB ground stations).'
                : 'Simulated CPCB NAQI demonstration patterns shown when offline or in demo mode — not medical diagnoses.'}
            </p>
            <p>
              Google Maps features subject to Google Maps End User Terms · Educational decision support.
            </p>
          </div>
        </footer>
      </div>
    </ErrorBoundary>
  );
}
