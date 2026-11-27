import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BarChart3,
  Check,
  GitCompareArrows,
  Loader2,
  Plus,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  DEMO_LOCATIONS,
  ORDERED_AQI_TIERS,
  POLLUTANT_METADATA,
  applyScenarioToLocation,
  getAqiCategory,
} from '../data/demoAirQualityData';
import {
  ComparisonCitySnapshot,
  ComparisonInsightResult,
  ComparisonPeriodId,
  DataProvenance,
  LiveAirQualityPayload,
  PollutantKey,
} from '../types/airQuality';

interface CityComparisonDashboardProps {
  initialCityId: string;
  onSyncComparisonSnapshots?: (snapshots: ComparisonCitySnapshot[]) => void;
}

const CITY_LINE_COLORS = ['#22d3ee', '#34d399', '#f59e0b', '#f472b6'];

const PERIOD_LABELS: Record<ComparisonPeriodId, string> = {
  live_24h: 'Live Verified (24h CAMS)',
  historical_7d: 'Historical Verified (7-Day CAMS)',
  simulated_24h: 'Simulated Demo Patterns',
};

function buildSimulatedSnapshot(cityId: string): ComparisonCitySnapshot | null {
  const loc = DEMO_LOCATIONS.find((c) => c.id === cityId);
  if (!loc) return null;
  const demo = applyScenarioToLocation(loc, 'baseline');
  const provenance: DataProvenance = {
    status: 'simulated_demo',
    providerName: 'BreatheWise Simulated Demo Dataset',
    providerType: 'simulated_demo',
    attribution:
      'Simulated Indian urban diurnal pattern using CPCB NAQI breakpoints — illustrative only.',
    observedAtIso: new Date().toISOString(),
    observedAtDisplay: `Demo (${loc.demoTimestamp})`,
    locationLabel: `${loc.city} — ${loc.district}`,
    coordinatesLabel: loc.coordinatesLabel,
    averagingNote: 'Simulated diurnal curve',
    limitations: 'Simulated demonstration figures, not live telemetry.',
    validPollutantCount: 6,
    isCpcbSufficient: true,
  };

  return {
    city: loc,
    aqi: demo.aqi,
    dominantPollutant: demo.dominantPollutant,
    pollutants: { ...loc.pollutants },
    weather: loc.weather,
    hourlyTrend: demo.hourlyTrend,
    weeklyTrend: demo.weeklyForecast,
    provenance,
  };
}

export function CityComparisonDashboard({
  initialCityId,
  onSyncComparisonSnapshots,
}: CityComparisonDashboardProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>(() => {
    const second =
      DEMO_LOCATIONS.find((c) => c.id !== initialCityId && c.city === 'Delhi')?.id ||
      DEMO_LOCATIONS.find((c) => c.id !== initialCityId)?.id ||
      DEMO_LOCATIONS[1].id;
    return [initialCityId, second];
  });
  const [period, setPeriod] = useState<ComparisonPeriodId>('live_24h');
  const [selectedPollutant, setSelectedPollutant] = useState<PollutantKey>('pm25');
  const [compatibleOnly, setCompatibleOnly] = useState<boolean>(true);
  const [cityToAdd, setCityToAdd] = useState<string>('');

  const [snapshots, setSnapshots] = useState<Record<string, ComparisonCitySnapshot>>({});
  const [loadingMap, setLoadingMap] = useState<Record<string, boolean>>({});
  const [aiInsights, setAiInsights] = useState<ComparisonInsightResult | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const fetchCitySnapshot = useCallback(
    async (cityId: string, targetPeriod: ComparisonPeriodId, forceRefresh = false) => {
      const city = DEMO_LOCATIONS.find((c) => c.id === cityId);
      if (!city) return;

      if (targetPeriod === 'simulated_24h') {
        const sim = buildSimulatedSnapshot(cityId);
        if (sim) {
          setSnapshots((prev) => ({ ...prev, [`${targetPeriod}:${cityId}`]: sim }));
        }
        return;
      }

      const key = `${targetPeriod}:${cityId}`;
      setLoadingMap((prev) => ({ ...prev, [key]: true }));
      try {
        const mode = targetPeriod === 'historical_7d' ? 'historical' : 'live';
        const qs = new URLSearchParams({
          lat: String(city.lat),
          lng: String(city.lng),
          city: city.city,
          mode,
        });
        if (forceRefresh) qs.set('refresh', 'true');

        const res = await fetch(`/api/air-quality?${qs.toString()}`, {
          signal: AbortSignal.timeout(10000),
        });
        const data = (await res.json()) as LiveAirQualityPayload & { error?: string };
        if (!res.ok || !data || typeof data.aqi !== 'number' || !data.provenance) {
          throw new Error(data?.error || `HTTP ${res.status}`);
        }
        setSnapshots((prev) => ({
          ...prev,
          [key]: {
            city,
            aqi: data.aqi,
            dominantPollutant: data.dominantPollutant,
            pollutants: data.pollutants,
            weather: data.weather ?? null,
            hourlyTrend: data.hourlyTrend,
            weeklyTrend: data.weeklyTrend,
            provenance: data.provenance,
            error: null,
          },
        }));
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Live feed unavailable';
        const fallback = buildSimulatedSnapshot(cityId);
        if (fallback) {
          setSnapshots((prev) => ({
            ...prev,
            [key]: {
              ...fallback,
              provenance: {
                ...fallback.provenance,
                status: 'fallback_demo',
                providerName: 'Simulated Demo Fallback (Live Feed Unavailable)',
                fallbackReason: msg,
              },
              error: msg,
            },
          }));
        }
      } finally {
        setLoadingMap((prev) => ({ ...prev, [key]: false }));
      }
    },
    []
  );

  useEffect(() => {
    selectedIds.forEach((id) => {
      const key = `${period}:${id}`;
      if (!snapshots[key] && !loadingMap[key]) {
        void fetchCitySnapshot(id, period);
      }
    });
  }, [selectedIds, period, snapshots, loadingMap, fetchCitySnapshot]);

  const activeSnapshots = useMemo(() => {
    return selectedIds
      .map((id) => snapshots[`${period}:${id}`])
      .filter((s): s is ComparisonCitySnapshot => Boolean(s));
  }, [selectedIds, period, snapshots]);

  useEffect(() => {
    onSyncComparisonSnapshots?.(activeSnapshots);
  }, [activeSnapshots, onSyncComparisonSnapshots]);

  // Compatibility checks (never mix simulated fallback with verified feeds unless user opts out)
  const expectedVerifiedStatus =
    period === 'historical_7d'
      ? 'historical_verified'
      : period === 'live_24h'
      ? 'live_verified'
      : 'simulated_demo';

  const compatibleSnapshots = useMemo(() => {
    if (!compatibleOnly) return activeSnapshots;
    return activeSnapshots.filter((s) => s.provenance.status === expectedVerifiedStatus);
  }, [activeSnapshots, compatibleOnly, expectedVerifiedStatus]);

  const excludedSnapshots = useMemo(() => {
    if (!compatibleOnly) return [];
    return activeSnapshots.filter((s) => s.provenance.status !== expectedVerifiedStatus);
  }, [activeSnapshots, compatibleOnly, expectedVerifiedStatus]);

  const chartCities = compatibleSnapshots.length >= 1 ? compatibleSnapshots : activeSnapshots;

  const sideBySideData = useMemo(() => {
    return chartCities.map((s, idx) => ({
      city: s.city.city,
      aqi: s.aqi ?? 0,
      hasData: typeof s.aqi === 'number' && s.aqi > 0,
      color: s.aqi !== null ? getAqiCategory(s.aqi).accentHex : '#64748b',
      lineColor: CITY_LINE_COLORS[idx % CITY_LINE_COLORS.length],
      status: s.provenance.status,
    }));
  }, [chartCities]);

  const pollutantMeta = POLLUTANT_METADATA[selectedPollutant];

  const pollutantChartData = useMemo(() => {
    return chartCities.map((s) => {
      const rawVal = s.pollutants[selectedPollutant];
      return {
        city: s.city.city,
        value: typeof rawVal === 'number' && Number.isFinite(rawVal) ? rawVal : 0,
        hasValue: typeof rawVal === 'number' && Number.isFinite(rawVal),
        unit: pollutantMeta.unit,
      };
    });
  }, [chartCities, selectedPollutant, pollutantMeta.unit]);

  const hourlyComparisonData = useMemo(() => {
    const hours = Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, '0')}:00`);
    return hours.map((hourLabel) => {
      const row: Record<string, string | number | null> = { hourLabel };
      for (const s of chartCities) {
        const pt = s.hourlyTrend.find((h) => h.hourLabel === hourLabel);
        row[s.city.city] =
          pt && typeof pt.aqi === 'number' && Number.isFinite(pt.aqi) && pt.aqi > 0
            ? pt.aqi
            : null;
      }
      return row;
    });
  }, [chartCities]);

  const historical7dAvailable =
    period === 'historical_7d' &&
    chartCities.some((c) => c.weeklyTrend.some((d) => !d.isSimulated));

  const historicalChartData = useMemo(() => {
    if (!historical7dAvailable) return [];
    const baseLabels =
      chartCities.find((c) => c.weeklyTrend.length > 0)?.weeklyTrend.map((d) => d.dateLabel) ?? [];
    return baseLabels.map((dateLabel, idx) => {
      const row: Record<string, string | number | null> = { dateLabel };
      for (const s of chartCities) {
        const pt = s.weeklyTrend[idx];
        row[s.city.city] = pt && typeof pt.aqi === 'number' ? pt.aqi : null;
      }
      return row;
    });
  }, [historical7dAvailable, chartCities]);

  const categoryDistributionData = useMemo(() => {
    return ORDERED_AQI_TIERS.map((tier) => {
      const row: Record<string, string | number> = { category: tier.shortLabel };
      for (const s of chartCities) {
        row[s.city.city] = s.hourlyTrend.filter(
          (h) => h.aqi > 0 && getAqiCategory(h.aqi).key === tier.key
        ).length;
      }
      return row;
    }).filter((row) =>
      chartCities.some((s) => Number(row[s.city.city] ?? 0) > 0)
    );
  }, [chartCities]);

  const xaiComparisonAnalysis = useMemo(() => {
    if (chartCities.length < 2) return null;

    const valid = chartCities.filter((s) => typeof s.aqi === 'number' && Number.isFinite(s.aqi)) as Array<
      ComparisonCitySnapshot & { aqi: number }
    >;
    if (valid.length < 2) return null;

    const sorted = [...valid].sort((a, b) => a.aqi - b.aqi);
    const cleanest = sorted[0];
    const highest = sorted[sorted.length - 1];
    const aqiDelta = highest.aqi - cleanest.aqi;

    const allSamePeriod = valid.every(
      (s) => s.provenance.observedAtDisplay === cleanest.provenance.observedAtDisplay
    );

    const allSameSource = valid.every(
      (s) => s.provenance.providerName === cleanest.provenance.providerName
    );

    const dominantMix = valid.map((s) => `${s.city.city} (${s.dominantPollutant})`).join(', ');

    return {
      cleanestCity: cleanest.city.city,
      cleanestAqi: cleanest.aqi,
      cleanestCategory: getAqiCategory(cleanest.aqi),
      highestCity: highest.city.city,
      highestAqi: highest.aqi,
      highestCategory: getAqiCategory(highest.aqi),
      aqiDelta,
      allSamePeriod,
      periodLabel: PERIOD_LABELS[period],
      allSameSource,
      providerName: cleanest.provenance.providerName,
      dominantMix,
      summary: `${cleanest.city.city} reports the lower AQI (${cleanest.aqi}, ${getAqiCategory(cleanest.aqi).shortLabel}), which is ${aqiDelta} points lower than ${highest.city.city} (${highest.aqi}, ${getAqiCategory(highest.aqi).shortLabel}).`,
    };
  }, [chartCities, period]);

  const availableCitiesToAdd = useMemo(
    () => DEMO_LOCATIONS.filter((c) => !selectedIds.includes(c.id)),
    [selectedIds]
  );

  const handleToggleCity = (cityId: string) => {
    if (selectedIds.includes(cityId)) {
      if (selectedIds.length <= 2) return; // keep at least 2 cities for comparison
      setSelectedIds((prev) => prev.filter((id) => id !== cityId));
      setAiInsights(null);
    } else if (selectedIds.length < 4) {
      setSelectedIds((prev) => [...prev, cityId]);
      setAiInsights(null);
    }
  };

  const handleAddFromDropdown = (cityId: string) => {
    if (!cityId || selectedIds.includes(cityId) || selectedIds.length >= 4) return;
    setSelectedIds((prev) => [...prev, cityId]);
    setCityToAdd('');
    setAiInsights(null);
  };

  const handleGenerateInsights = async () => {
    if (chartCities.length < 2) {
      setAiError('At least 2 compatible cities with loaded data are required for AI comparison.');
      return;
    }
    setAiLoading(true);
    setAiError(null);
    try {
      const payloadCities = chartCities.map((s) => {
        const validHrs = s.hourlyTrend.filter((h) => h.aqi > 0).map((h) => h.aqi);
        return {
          city: s.city.city,
          aqi: s.aqi,
          category: s.aqi !== null ? getAqiCategory(s.aqi).label : 'Unavailable',
          dominantPollutant: s.dominantPollutant,
          pm25: s.pollutants.pm25,
          pm10: s.pollutants.pm10,
          tempC: s.weather?.tempC ?? null,
          humidityPct: s.weather?.humidityPct ?? null,
          status: s.provenance.status,
          providerName: s.provenance.providerName,
          observedAt: s.provenance.observedAtDisplay,
          hourlyMin: validHrs.length > 0 ? Math.min(...validHrs) : null,
          hourlyMax: validHrs.length > 0 ? Math.max(...validHrs) : null,
        };
      });

      const res = await fetch('/api/compare-insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cities: payloadCities,
          periodLabel: PERIOD_LABELS[period],
          compatibilityNote: compatibleOnly
            ? `Strict compatibility enabled (${expectedVerifiedStatus} feeds compared together).`
            : 'Mixed provenance allowed by user; note simulated vs verified differences clearly.',
        }),
      });
      const json = (await res.json()) as ComparisonInsightResult & { error?: string };
      if (!res.ok || !json.summary) {
        throw new Error(json.error || 'Unable to generate AI city comparison insights.');
      }
      setAiInsights(json);
    } catch (err: unknown) {
      setAiError(err instanceof Error ? err.message : 'Unable to reach AI Comparison Insights.');
    } finally {
      setAiLoading(false);
    }
  };

  const isAnyLoading = selectedIds.some((id) => loadingMap[`${period}:${id}`]);

  return (
    <section
      id="city-comparison"
      aria-labelledby="city-comparison-heading"
      className="space-y-6"
    >
      {/* Header & Controls */}
      <div className="bw-surface-gradient rounded-2xl border border-cyan-400/20 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono font-semibold text-cyan-300">
              <GitCompareArrows className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Multi-City Air Quality Comparison &amp; Intelligence</span>
            </div>
            <h1
              id="city-comparison-heading"
              className="mt-1 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl"
            >
              Compare Up to 4 Indian Cities Side by Side
            </h1>
            <p className="mt-1.5 max-w-3xl text-sm text-slate-300">
              Compare CPCB NAQI, dominant pollutants, PM2.5/PM10 levels, weather, and hourly trends across India. Simulated feeds and verified Copernicus CAMS feeds are strictly separated.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                selectedIds.forEach((id) => void fetchCitySnapshot(id, period, true));
              }}
              disabled={isAnyLoading || period === 'simulated_24h'}
              className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-600 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-100 hover:border-cyan-400/50 disabled:opacity-45 cursor-pointer"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 text-cyan-300 ${isAnyLoading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Refresh Feeds</span>
            </button>

            <button
              type="button"
              onClick={() => void handleGenerateInsights()}
              disabled={aiLoading || chartCities.length < 2}
              className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
            >
              {aiLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{aiLoading ? 'Analyzing Cities...' : 'Generate AI City Insights'}</span>
            </button>
          </div>
        </div>

        {/* City Picker + Period + Pollutant + Compatibility Controls */}
        <div className="grid grid-cols-1 gap-4 border-t border-slate-800/80 pt-4 lg:grid-cols-12 lg:items-end">
          <div className="space-y-2 lg:col-span-6">
            <span className="block text-xs font-medium text-slate-300">
              Selected Cities ({selectedIds.length}/4 · Min 2)
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {selectedIds.map((id, idx) => {
                const city = DEMO_LOCATIONS.find((c) => c.id === id);
                if (!city) return null;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleToggleCity(id)}
                    disabled={selectedIds.length <= 2}
                    title={
                      selectedIds.length <= 2
                        ? 'Keep at least 2 cities for comparison'
                        : `Remove ${city.city}`
                    }
                    className="inline-flex min-h-[36px] items-center gap-2 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:border-rose-400/50 disabled:cursor-default cursor-pointer"
                  >
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: CITY_LINE_COLORS[idx % CITY_LINE_COLORS.length] }}
                      aria-hidden="true"
                    />
                    <span>{city.city}</span>
                    {selectedIds.length > 2 && (
                      <X className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    )}
                  </button>
                );
              })}

              {selectedIds.length < 4 && availableCitiesToAdd.length > 0 && (
                <div className="flex items-center gap-1.5">
                  <select
                    aria-label="Add city to comparison"
                    value={cityToAdd}
                    onChange={(e) => handleAddFromDropdown(e.target.value)}
                    className="min-h-[36px] rounded-lg border border-cyan-400/40 bg-slate-950 px-2.5 py-1 text-xs text-cyan-200"
                  >
                    <option value="">+ Add City...</option>
                    {availableCitiesToAdd.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.city} ({c.state})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:col-span-6">
            <div>
              <label htmlFor="cmp-period" className="mb-1 block text-xs font-medium text-slate-300">
                Comparison Period
              </label>
              <select
                id="cmp-period"
                value={period}
                onChange={(e) => {
                  setPeriod(e.target.value as ComparisonPeriodId);
                  setAiInsights(null);
                }}
                className="min-h-[38px] w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
              >
                <option value="live_24h">Live Verified (24h)</option>
                <option value="historical_7d">Historical Verified (7 Days)</option>
                <option value="simulated_24h">Simulated Demo</option>
              </select>
            </div>

            <div>
              <label htmlFor="cmp-pollutant" className="mb-1 block text-xs font-medium text-slate-300">
                Pollutant Focus
              </label>
              <select
                id="cmp-pollutant"
                value={selectedPollutant}
                onChange={(e) => setSelectedPollutant(e.target.value as PollutantKey)}
                className="min-h-[38px] w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
              >
                {(Object.keys(POLLUTANT_METADATA) as PollutantKey[]).map((k) => (
                  <option key={k} value={k}>
                    {POLLUTANT_METADATA[k].symbol} ({POLLUTANT_METADATA[k].unit})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-end">
              <button
                type="button"
                onClick={() => setCompatibleOnly((v) => !v)}
                className={`inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  compatibleOnly
                    ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                    : 'border-slate-700 bg-slate-900 text-slate-300'
                }`}
              >
                {compatibleOnly ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>Compatible Only</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Compatibility Warning if any city fell back or mixed */}
      {excludedSnapshots.length > 0 && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-2xl border border-amber-400/35 bg-amber-500/10 p-4 text-xs text-amber-100"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
          <div>
            <p className="font-semibold text-amber-200">
              Incompatible source separated from verified charts
            </p>
            <p className="mt-0.5 text-amber-100/90">
              {excludedSnapshots.map((s) => s.city.city).join(', ')} returned fallback/different provenance and {excludedSnapshots.length === 1 ? 'was' : 'were'} excluded from direct cross-city ranking so simulated and verified readings are never mixed. Toggle &ldquo;Compatible Only&rdquo; off if you want to inspect them side by side with provenance tags.
            </p>
          </div>
        </div>
      )}

      {/* Simulated ranking disclaimer */}
      {period === 'simulated_24h' && (
        <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
          Simulated Demonstration Mode: Rankings and pollutant figures below illustrate diurnal urban patterns and are not real-world official city rankings.
        </div>
      )}

      {/* City Comparison Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {selectedIds.map((id, idx) => {
          const snap = snapshots[`${period}:${id}`];
          const isLoading = loadingMap[`${period}:${id}`];
          const cityMeta = DEMO_LOCATIONS.find((c) => c.id === id);

          if (!snap || isLoading) {
            return (
              <div
                key={id}
                className="bw-glass-card rounded-2xl border border-slate-700/60 p-5 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="font-display text-base font-bold text-white">
                    {cityMeta?.city || id}
                  </span>
                  <Loader2 className="h-4 w-4 animate-spin text-cyan-400" aria-hidden="true" />
                </div>
                <p className="text-xs text-slate-400">
                  Loading {PERIOD_LABELS[period]}...
                </p>
              </div>
            );
          }

          const cat = snap.aqi !== null ? getAqiCategory(snap.aqi) : null;
          const isVerified =
            snap.provenance.status === 'live_verified' ||
            snap.provenance.status === 'historical_verified';
          const statusLabel =
            snap.provenance.status === 'live_verified'
              ? 'Live Verified'
              : snap.provenance.status === 'historical_verified'
              ? 'Historical Verified'
              : snap.provenance.status === 'fallback_demo'
              ? 'Demo Fallback'
              : 'Simulated Demo';

          return (
            <article
              key={id}
              className="bw-glass-card rounded-2xl border border-slate-700/60 p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-mono text-slate-400">
                    <span
                      className="font-semibold"
                      style={{ color: CITY_LINE_COLORS[idx % CITY_LINE_COLORS.length] }}
                    >
                      {statusLabel}
                    </span>
                    {' · '}
                    {snap.city.state}
                  </p>
                  <h2 className="mt-0.5 font-display text-lg font-bold text-white">
                    {snap.city.city}
                  </h2>
                </div>
                <div className="text-right">
                  <span
                    className={`font-mono text-2xl font-bold tabular-nums ${
                      cat ? cat.textClass : 'text-amber-300'
                    }`}
                  >
                    {snap.aqi !== null ? snap.aqi : 'N/A'}
                  </span>
                  <span className="block text-[11px] text-slate-300">
                    {cat ? cat.shortLabel : 'Unavailable'}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 border-t border-slate-800 pt-3 text-xs">
                <div>
                  <span className="text-[11px] text-slate-400">Dominant</span>
                  <p className="font-mono font-semibold text-white">{snap.dominantPollutant}</p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400">PM2.5 / PM10</span>
                  <p className="font-mono font-semibold tabular-nums text-slate-200">
                    {snap.pollutants.pm25 ?? 'N/A'} / {snap.pollutants.pm10 ?? 'N/A'}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400">Temp &amp; Humidity</span>
                  <p className="font-mono tabular-nums text-slate-200">
                    {snap.weather
                      ? `${snap.weather.tempC}°C · ${snap.weather.humidityPct}%`
                      : 'Unavailable'}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400">Observed</span>
                  <p className="truncate text-slate-300" title={snap.provenance.observedAtDisplay}>
                    {snap.provenance.observedAtDisplay}
                  </p>
                </div>
              </div>

              <p className="border-t border-slate-800/80 pt-2 text-[11px] text-slate-400">
                Source: {snap.provenance.providerName}
                {!isVerified && snap.error ? ` (Fallback reason: ${snap.error})` : ''}
              </p>
            </article>
          );
        })}
      </div>

      {/* Explainable AI (XAI) Comparative Analysis Card */}
      {xaiComparisonAnalysis && (
        <div className="bw-glass-card rounded-2xl border border-cyan-400/30 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-cyan-400/30 bg-cyan-500/15 text-cyan-300">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-white">
                  Explainable AI (XAI) Cross-City Comparative Analysis
                </h3>
                <p className="text-xs text-slate-400">
                  Deterministic reasoning explaining environmental, meteorological, and provenance differences
                </p>
              </div>
            </div>

            <span className="rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1 font-mono text-xs font-semibold text-emerald-200">
              Cleanest: {xaiComparisonAnalysis.cleanestCity} (NAQI {xaiComparisonAnalysis.cleanestAqi})
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4 text-xs">
            {/* 1. Relative Ranking & Delta */}
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 space-y-1.5">
              <span className="font-semibold text-cyan-300">1. Reading Difference (Δ NAQI):</span>
              <p className="leading-relaxed text-slate-300">
                <strong className="text-white">{xaiComparisonAnalysis.cleanestCity}</strong> reports{' '}
                <strong className="text-emerald-300 font-mono">NAQI {xaiComparisonAnalysis.cleanestAqi}</strong>, which is{' '}
                <strong className="text-white font-mono">{xaiComparisonAnalysis.aqiDelta} points lower</strong> than{' '}
                <strong className="text-rose-300">{xaiComparisonAnalysis.highestCity}</strong> ({xaiComparisonAnalysis.highestAqi}).
              </p>
            </div>

            {/* 2. Temporal Comparability */}
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 space-y-1.5">
              <span className="font-semibold text-emerald-300">2. Observation Period &amp; Time:</span>
              <p className="leading-relaxed text-slate-300">
                {xaiComparisonAnalysis.allSamePeriod ? (
                  <>
                    Both feeds represent synchronous observations ({xaiComparisonAnalysis.periodLabel}), providing an aligned temporal baseline.
                  </>
                ) : (
                  <>
                    Observation timestamps vary slightly across cities; evaluate relative comparisons with temporal buffer allowances.
                  </>
                )}
              </p>
            </div>

            {/* 3. Provenance & Method Comparability */}
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 space-y-1.5">
              <span className="font-semibold text-amber-300">3. Source Comparability:</span>
              <p className="leading-relaxed text-slate-300">
                {xaiComparisonAnalysis.allSameSource ? (
                  <>
                    Directly comparable: Both readings utilize {xaiComparisonAnalysis.providerName} atmospheric chemical reanalysis on uniform CPCB breakpoints.
                  </>
                ) : (
                  <>
                    Caution: Readings originate from different provider types; avoid treating distinct sensor models as identical ground measurements.
                  </>
                )}
              </p>
            </div>

            {/* 4. Meteorological & Geographic Drivers */}
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 space-y-1.5">
              <span className="font-semibold text-rose-300">4. Geographic &amp; Pollutant Mix:</span>
              <p className="leading-relaxed text-slate-300">
                Dominant mixes: {xaiComparisonAnalysis.dominantMix}. Landlocked northern basins trap emissions in shallow thermal inversion boundaries, whereas peninsular coastal hubs benefit from marine wind ventilation.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Charts Grid */}
      {chartCities.length >= 1 && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Chart 1: Side-by-Side AQI */}
          <div className="bw-glass-card rounded-2xl border border-slate-700/60 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-white flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-cyan-400" aria-hidden="true" />
                <span>Side-by-Side CPCB NAQI Comparison</span>
              </h3>
              <span className="text-[11px] text-slate-400">{PERIOD_LABELS[period]}</span>
            </div>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sideBySideData} margin={{ top: 10, right: 12, left: -14, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                  <XAxis dataKey="city" stroke="#64748b" tick={{ fill: '#cbd5e1', fontSize: 11 }} />
                  <YAxis stroke="#64748b" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      border: '1px solid #334155',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="aqi" name="CPCB NAQI" radius={[6, 6, 0, 0]}>
                    {sideBySideData.map((entry) => (
                      <Cell key={entry.city} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Chart 2: Pollutant Comparison */}
          <div className="bw-glass-card rounded-2xl border border-slate-700/60 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-white">
                {pollutantMeta.symbol} Concentration ({pollutantMeta.unit})
              </h3>
              <span className="text-[11px] text-slate-400">
                CPCB Limit: {pollutantMeta.cpcbLimit} {pollutantMeta.unit}
              </span>
            </div>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={pollutantChartData} margin={{ top: 10, right: 12, left: -14, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                  <XAxis dataKey="city" stroke="#64748b" tick={{ fill: '#cbd5e1', fontSize: 11 }} />
                  <YAxis stroke="#64748b" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      border: '1px solid #334155',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                    formatter={(val: unknown, _n, item) => {
                      const p = item?.payload as { hasValue?: boolean; unit?: string } | undefined;
                      if (!p?.hasValue) return ['Unavailable', pollutantMeta.symbol];
                      return [`${val} ${p.unit}`, pollutantMeta.symbol];
                    }}
                  />
                  <Bar dataKey="value" fill="#22d3ee" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Chart 3: Hourly Trend Comparison */}
          <div className="bw-glass-card rounded-2xl border border-slate-700/60 p-5 space-y-3 lg:col-span-2">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-white">
                24-Hour Hourly NAQI Pattern Comparison
              </h3>
              <span className="text-[11px] text-slate-400">
                Missing hours remain disconnected (not fabricated)
              </span>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={hourlyComparisonData} margin={{ top: 10, right: 12, left: -14, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis
                    dataKey="hourLabel"
                    stroke="#64748b"
                    tick={{ fill: '#94a3b8', fontSize: 10 }}
                    interval={2}
                  />
                  <YAxis stroke="#64748b" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      border: '1px solid #334155',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  {chartCities.map((s, idx) => (
                    <Line
                      key={s.city.id}
                      type="monotone"
                      dataKey={s.city.city}
                      stroke={CITY_LINE_COLORS[idx % CITY_LINE_COLORS.length]}
                      strokeWidth={2.2}
                      dot={false}
                      connectNulls={false}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Chart 4: 7-Day Historical Comparison (Verified Only) */}
          <div className="bw-glass-card rounded-2xl border border-slate-700/60 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-white">
                7-Day Historical Comparison (Verified Only)
              </h3>
              <span className="text-[11px] text-slate-400">CAMS Past 7 Days</span>
            </div>
            {historical7dAvailable && historicalChartData.length > 0 ? (
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={historicalChartData} margin={{ top: 10, right: 12, left: -14, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="dateLabel" stroke="#64748b" tick={{ fill: '#cbd5e1', fontSize: 10 }} />
                    <YAxis stroke="#64748b" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        border: '1px solid #334155',
                        borderRadius: '10px',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    {chartCities.map((s, idx) => (
                      <Line
                        key={s.city.id}
                        type="monotone"
                        dataKey={s.city.city}
                        stroke={CITY_LINE_COLORS[idx % CITY_LINE_COLORS.length]}
                        strokeWidth={2}
                        dot={{ r: 3 }}
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="flex h-56 items-center justify-center rounded-xl border border-dashed border-slate-700 bg-slate-950/60 p-6 text-center text-xs text-slate-400">
                Switch Comparison Period to &ldquo;Historical Verified (7 Days)&rdquo; to compare past 7-day verified Copernicus CAMS archives. Simulated demo modes are never plotted as verified historical averages.
              </div>
            )}
          </div>

          {/* Chart 5: Hourly Category Distribution */}
          <div className="bw-glass-card rounded-2xl border border-slate-700/60 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-white">
                Hourly Category Distribution (Hours per Tier)
              </h3>
              <span className="text-[11px] text-slate-400">24h Breakdown</span>
            </div>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryDistributionData} margin={{ top: 10, right: 12, left: -14, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                  <XAxis dataKey="category" stroke="#64748b" tick={{ fill: '#cbd5e1', fontSize: 10 }} />
                  <YAxis stroke="#64748b" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      border: '1px solid #334155',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  {chartCities.map((s, idx) => (
                    <Bar
                      key={s.city.id}
                      dataKey={s.city.city}
                      fill={CITY_LINE_COLORS[idx % CITY_LINE_COLORS.length]}
                      radius={[4, 4, 0, 0]}
                    />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Gemini AI City Comparison Insights */}
      {aiError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-rose-400/35 bg-rose-500/10 p-3 text-xs text-rose-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" aria-hidden="true" />
          <span>{aiError}</span>
        </div>
      )}

      {aiInsights && (
        <div className="bw-surface-gradient rounded-2xl border border-emerald-400/25 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-white">
              Gemini AI Multi-City Insights
            </h3>
            <span className="font-mono text-xs text-emerald-300">
              Grounded strictly in supplied comparison data
            </span>
          </div>
          <p className="text-sm text-slate-200 leading-relaxed">{aiInsights.summary}</p>
          <div className="grid grid-cols-1 gap-4 border-t border-slate-800 pt-4 text-xs md:grid-cols-2">
            <div>
              <span className="font-semibold text-emerald-300">Lowest Reported AQI:</span>
              <p className="mt-1 text-slate-300 leading-relaxed">{aiInsights.lowestCityNote}</p>
            </div>
            <div>
              <span className="font-semibold text-cyan-300">Largest Pollutant Differences:</span>
              <p className="mt-1 text-slate-300 leading-relaxed">{aiInsights.pollutantDifferences}</p>
            </div>
            <div>
              <span className="font-semibold text-amber-300">Hourly Pattern Comparison:</span>
              <p className="mt-1 text-slate-300 leading-relaxed">{aiInsights.hourlyComparison}</p>
            </div>
            <div>
              <span className="font-semibold text-slate-200">Possible Urban Context &amp; Limitations:</span>
              <p className="mt-1 text-slate-300 leading-relaxed">
                {aiInsights.environmentalContext} {aiInsights.limitations}
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
