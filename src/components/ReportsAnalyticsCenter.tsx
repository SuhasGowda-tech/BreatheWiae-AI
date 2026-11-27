import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BarChart3,
  Download,
  Eye,
  FileText,
  Loader2,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  DEMO_LOCATIONS,
  applyScenarioToLocation,
  getAqiCategory,
} from '../data/demoAirQualityData';
import {
  ComparisonCitySnapshot,
  DailyPoint,
  DataModeId,
  DataProvenance,
  HourlyPoint,
  LiveAirQualityPayload,
  PollutantKey,
  PollutantReading,
  PollutionPredictionResult,
  ReportCustomizationConfig,
  ReportSectionKey,
  ScheduleActivity,
  UrbanLocationDemo,
  WeatherSnapshot,
} from '../types/airQuality';
import { computeAnalyticsSummary } from '../utils/analyticsEngine';
import { downloadBreatheWisePdf } from '../utils/pdfReportGenerator';
import { generatePollutionPrediction } from '../utils/predictionEngine';

interface ReportsAnalyticsCenterProps {
  selectedCity: UrbanLocationDemo;
  dataMode: DataModeId;
  aqi: number;
  dominantPollutant: string;
  pollutants: PollutantReading[];
  hourlyTrend: HourlyPoint[];
  weeklyForecast: DailyPoint[];
  weather: WeatherSnapshot;
  provenance: DataProvenance;
  comparisonCities: ComparisonCitySnapshot[];
  plannerActivities: ScheduleActivity[];
  simulatorSummary: {
    scenarioTitle: string;
    preference: string;
    topOptionTitle: string;
    topOptionAqi: number;
  };
  activePrediction: PollutionPredictionResult | null;
}

const SECTION_LABELS: Record<ReportSectionKey, string> = {
  overview_location: 'Selected City & Executive Summary',
  pollutants: 'Pollutant Readings (CPCB vs WHO)',
  weather: 'Weather Snapshot',
  hourly_trend: '24-Hour Hourly Trend & Chart',
  weekly_trend: '7-Day / Multi-Day Trend',
  city_comparison: 'Multi-City Comparison Results',
  ai_planner: 'AI Daily Planner Schedule',
  tradeoff_simulator: 'Trade-off Simulator Summary',
  aqi_prediction: 'AQI Trend Prediction & Methodology',
};

export function ReportsAnalyticsCenter({
  selectedCity,
  dataMode,
  aqi,
  dominantPollutant,
  pollutants,
  hourlyTrend,
  weeklyForecast,
  weather,
  provenance,
  comparisonCities,
  plannerActivities,
  simulatorSummary,
  activePrediction,
}: ReportsAnalyticsCenterProps) {
  const [reportCityId, setReportCityId] = useState<string>(selectedCity.id);
  const [reportPeriod, setReportPeriod] = useState<'active_24h' | 'historical_7d' | 'simulated_demo'>(
    dataMode === 'verified_historical'
      ? 'historical_7d'
      : dataMode === 'simulated_demo'
      ? 'simulated_demo'
      : 'active_24h'
  );
  const [includeCharts, setIncludeCharts] = useState(true);
  const [showPreview, setShowPreview] = useState(false);
  const [sections, setSections] = useState<Record<ReportSectionKey, boolean>>({
    overview_location: true,
    pollutants: true,
    weather: true,
    hourly_trend: true,
    weekly_trend: true,
    city_comparison: true,
    ai_planner: true,
    tradeoff_simulator: true,
    aqi_prediction: true,
  });

  // Optional custom city/period dataset when user picks a different city or period inside Reports
  const [customPayload, setCustomPayload] = useState<LiveAirQualityPayload | null>(null);
  const [customLoading, setCustomLoading] = useState(false);
  const [customError, setCustomError] = useState<string | null>(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfFeedback, setPdfFeedback] = useState<string | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);

  useEffect(() => {
    setReportCityId(selectedCity.id);
  }, [selectedCity.id]);

  const targetCity = useMemo(
    () => DEMO_LOCATIONS.find((c) => c.id === reportCityId) ?? selectedCity,
    [reportCityId, selectedCity]
  );

  const matchesWorkspace =
    reportCityId === selectedCity.id &&
    ((reportPeriod === 'active_24h' && dataMode === 'verified_live') ||
      (reportPeriod === 'historical_7d' && dataMode === 'verified_historical') ||
      (reportPeriod === 'simulated_demo' && dataMode === 'simulated_demo'));

  useEffect(() => {
    if (matchesWorkspace || reportPeriod === 'simulated_demo') {
      setCustomPayload(null);
      setCustomError(null);
      return;
    }

    let cancelled = false;
    setCustomLoading(true);
    setCustomError(null);

    const apiMode = reportPeriod === 'historical_7d' ? 'historical' : 'live';
    const qs = new URLSearchParams({
      lat: String(targetCity.lat),
      lng: String(targetCity.lng),
      city: targetCity.city,
      mode: apiMode,
    });

    fetch(`/api/air-quality?${qs.toString()}`, { signal: AbortSignal.timeout(10000) })
      .then(async (res) => {
        const body = (await res.json()) as LiveAirQualityPayload & { error?: string };
        if (!res.ok || !body || typeof body.aqi !== 'number') {
          throw new Error(body?.error || 'Unable to load city report dataset.');
        }
        if (!cancelled) {
          setCustomPayload(body);
          setCustomError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setCustomPayload(null);
          setCustomError(err instanceof Error ? err.message : 'Unable to fetch report data.');
        }
      })
      .finally(() => {
        if (!cancelled) setCustomLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [matchesWorkspace, reportPeriod, targetCity.lat, targetCity.lng, targetCity.city]);

  const effectiveBundle = useMemo(() => {
    if (matchesWorkspace) {
      return {
        aqi,
        dominantPollutant,
        pollutants,
        hourlyTrend,
        weeklyForecast,
        weather,
        provenance,
      };
    }
    if (reportPeriod !== 'simulated_demo' && customPayload) {
      return {
        aqi: customPayload.aqi,
        dominantPollutant: customPayload.dominantPollutant,
        pollutants: (Object.keys(customPayload.pollutants) as PollutantKey[])
          .filter((k) => typeof customPayload.pollutants[k] === 'number')
          .map((k) => {
            const base = pollutants.find((p) => p.key === k) ?? {
              key: k,
              symbol: k.toUpperCase(),
              name: k.toUpperCase(),
              category: 'particulate' as const,
              unit: k === 'co' ? 'mg/m³' : 'µg/m³',
              whoGuideline: 50,
              cpcbLimit: 100,
              whoPeriod: '',
              scaleAnalogy: '',
              primarySource: '',
              healthEffect: '',
              mitigationTip: '',
            };
            return {
              ...base,
              value: customPayload.pollutants[k] as number,
              subIndexAqi: customPayload.subIndices[k] ?? 0,
            };
          }),
        hourlyTrend: customPayload.hourlyTrend,
        weeklyForecast: customPayload.weeklyTrend,
        weather: customPayload.weather ?? targetCity.weather,
        provenance: customPayload.provenance,
      };
    }

    const demo = applyScenarioToLocation(targetCity, 'baseline');
    const demoProv: DataProvenance = {
      status: reportPeriod !== 'simulated_demo' && customError ? 'fallback_demo' : 'simulated_demo',
      providerName:
        reportPeriod !== 'simulated_demo' && customError
          ? 'Simulated Demo Fallback (Live Unavailable)'
          : 'BreatheWise Simulated Demo Dataset',
      providerType: 'simulated_demo',
      attribution:
        'Illustrative Indian urban diurnal curve using CPCB NAQI breakpoints — not live measurements.',
      observedAtIso: new Date().toISOString(),
      observedAtDisplay: `Demo snapshot (${targetCity.demoTimestamp})`,
      locationLabel: `${targetCity.city} — ${targetCity.district}`,
      coordinatesLabel: targetCity.coordinatesLabel,
      averagingNote: 'Simulated baseline diurnal pattern',
      limitations: 'Simulated data must not be treated as real-world historical statistics.',
      validPollutantCount: demo.pollutants.length,
      isCpcbSufficient: true,
      fallbackReason: customError,
    };

    return {
      aqi: demo.aqi,
      dominantPollutant: demo.dominantPollutant,
      pollutants: demo.pollutants,
      hourlyTrend: demo.hourlyTrend,
      weeklyForecast: demo.weeklyForecast,
      weather: targetCity.weather,
      provenance: demoProv,
    };
  }, [
    matchesWorkspace,
    aqi,
    dominantPollutant,
    pollutants,
    hourlyTrend,
    weeklyForecast,
    weather,
    provenance,
    reportPeriod,
    customPayload,
    targetCity,
    customError,
  ]);

  const effectivePrediction = useMemo(() => {
    if (matchesWorkspace && activePrediction) return activePrediction;
    return generatePollutionPrediction({
      cityLabel: `${targetCity.city}, ${targetCity.state}`,
      hourlyTrend: effectiveBundle.hourlyTrend,
      pollutants: effectiveBundle.pollutants,
      weather: effectiveBundle.weather,
      provenance: effectiveBundle.provenance,
      horizonHours: 12,
    });
  }, [matchesWorkspace, activePrediction, targetCity.city, targetCity.state, effectiveBundle]);

  const analytics = useMemo(
    () =>
      computeAnalyticsSummary(
        effectiveBundle.hourlyTrend,
        effectiveBundle.provenance,
        effectivePrediction
      ),
    [effectiveBundle.hourlyTrend, effectiveBundle.provenance, effectivePrediction]
  );

  const periodLabel =
    reportPeriod === 'historical_7d'
      ? 'Past 7 Days (CAMS Archive)'
      : reportPeriod === 'simulated_demo'
      ? 'Simulated 24h Diurnal Pattern'
      : 'Active 24-Hour Window';

  const reportConfig: ReportCustomizationConfig = {
    cityId: targetCity.id,
    periodLabel,
    includeCharts,
    sections,
  };

  const toggleSection = (key: ReportSectionKey) => {
    setSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleDownloadPdf = async () => {
    setPdfLoading(true);
    setPdfError(null);
    setPdfFeedback(null);
    try {
      const res = await downloadBreatheWisePdf({
        city: targetCity,
        aqi: effectiveBundle.aqi,
        dominantPollutant: effectiveBundle.dominantPollutant,
        provenance: effectiveBundle.provenance,
        weather: effectiveBundle.weather,
        pollutants: effectiveBundle.pollutants,
        hourlyTrend: effectiveBundle.hourlyTrend,
        weeklyForecast: effectiveBundle.weeklyForecast,
        analytics,
        config: reportConfig,
        comparisonCities,
        plannerActivities,
        simulatorSummary,
        prediction: effectivePrediction,
      });
      setPdfFeedback(
        `Generated & downloaded ${res.fileName} (${res.pageCount} A4 page${res.pageCount === 1 ? '' : 's'}, ${(res.byteLength / 1024).toFixed(1)} KB).`
      );
    } catch (err: unknown) {
      setPdfError(
        err instanceof Error ? err.message : 'Unable to generate PDF report.'
      );
    } finally {
      setPdfLoading(false);
    }
  };

  const isVerified =
    effectiveBundle.provenance.status === 'live_verified' ||
    effectiveBundle.provenance.status === 'historical_verified';

  const cityToCityDiff = useMemo(() => {
    const valid = comparisonCities.filter((c) => typeof c.aqi === 'number' && c.aqi > 0);
    if (valid.length < 2) return null;
    const sorted = [...valid].sort((a, b) => (a.aqi ?? 0) - (b.aqi ?? 0));
    const lowest = sorted[0];
    const highest = sorted[sorted.length - 1];
    return {
      lowestCity: lowest.city.city,
      lowestAqi: lowest.aqi!,
      highestCity: highest.city.city,
      highestAqi: highest.aqi!,
      gap: (highest.aqi ?? 0) - (lowest.aqi ?? 0),
    };
  }, [comparisonCities]);

  return (
    <section
      id="reports-analytics"
      aria-labelledby="reports-analytics-heading"
      className="space-y-6"
    >
      {/* Header */}
      <div className="bw-surface-gradient rounded-2xl border border-emerald-400/20 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono font-semibold text-emerald-300">
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reports &amp; Analytics · A4 PDF Generation Centre</span>
            </div>
            <h1
              id="reports-analytics-heading"
              className="mt-1 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl"
            >
              Environmental Analytics &amp; Downloadable PDF Reports
            </h1>
            <p className="mt-1.5 max-w-3xl text-sm text-slate-300">
              Inspect validated period metrics, customize report sections, preview summaries, and export formatted A4 PDF reports with clear live/historical vs simulated labels.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowPreview((v) => !v)}
              className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-600 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-100 hover:border-cyan-400/50 cursor-pointer"
            >
              <Eye className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
              <span>{showPreview ? 'Hide Preview' : 'Preview Report'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleDownloadPdf()}
              disabled={pdfLoading || customLoading}
              className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
            >
              {pdfLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{pdfLoading ? 'Building A4 PDF...' : 'Download A4 PDF Report'}</span>
            </button>
          </div>
        </div>

        {/* Status Note */}
        <div className="border-t border-slate-800/80 pt-3 text-xs text-slate-300">
          <span className={`font-mono font-semibold ${isVerified ? 'text-emerald-300' : 'text-amber-300'}`}>
            {isVerified ? 'Verified Data Mode' : 'Simulated Demonstration Data'}
          </span>
          {' · '}
          <span>{effectiveBundle.provenance.providerName}</span>
          {' · '}
          <span className="text-slate-400">{analytics.dataCompatibilityNote}</span>
        </div>
      </div>

      {pdfFeedback && (
        <div
          role="status"
          className="rounded-xl border border-emerald-400/35 bg-emerald-500/10 p-3.5 text-xs font-medium text-emerald-200"
        >
          {pdfFeedback}
        </div>
      )}

      {(pdfError || customError) && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-rose-400/35 bg-rose-500/10 p-3 text-xs text-rose-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" aria-hidden="true" />
          <span>{pdfError || customError}</span>
        </div>
      )}

      {/* Analytics KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="bw-glass-card rounded-2xl border border-slate-700/60 p-4 space-y-1">
          <span className="text-xs text-slate-400">
            Period Average NAQI ({isVerified ? 'Verified' : 'Simulated'})
          </span>
          <p className="font-mono text-2xl font-bold tabular-nums text-white">
            {analytics.averageAqi !== null ? analytics.averageAqi : 'Unavailable'}
          </p>
          <span className="block text-[11px] text-slate-400">
            {analytics.validHourlyCount} valid hourly slots
          </span>
        </div>

        <div className="bw-glass-card rounded-2xl border border-slate-700/60 p-4 space-y-1">
          <span className="text-xs text-slate-400">Highest / Lowest Observed</span>
          <p className="font-mono text-xl font-bold tabular-nums text-cyan-300">
            {analytics.highestAqi && analytics.lowestAqi
              ? `${analytics.highestAqi.value} / ${analytics.lowestAqi.value}`
              : 'Unavailable'}
          </p>
          <span className="block text-[11px] text-slate-400">
            {analytics.highestAqi && analytics.lowestAqi
              ? `Peak ${analytics.highestAqi.label} · Low ${analytics.lowestAqi.label}`
              : 'Insufficient hourly records'}
          </span>
        </div>

        <div className="bw-glass-card rounded-2xl border border-slate-700/60 p-4 space-y-1">
          <span className="text-xs text-slate-400">Hourly Spread (Max − Min)</span>
          <p className="font-mono text-2xl font-bold tabular-nums text-emerald-300">
            {analytics.hourlySpread !== null ? `${analytics.hourlySpread} pts` : 'Unavailable'}
          </p>
          <span className="block text-[11px] text-slate-400">
            {cityToCityDiff
              ? `Cross-city gap: ${cityToCityDiff.gap} (${cityToCityDiff.lowestCity} vs ${cityToCityDiff.highestCity})`
              : 'Select 2+ cities in Compare for cross-city gap'}
          </span>
        </div>

        <div className="bw-glass-card rounded-2xl border border-slate-700/60 p-4 space-y-1">
          <span className="text-xs text-slate-400">Predicted vs. Observed (+1h)</span>
          <p className="font-mono text-2xl font-bold tabular-nums text-slate-200">
            {analytics.predictionVsObservedDelta !== null
              ? `${analytics.predictionVsObservedDelta >= 0 ? '+' : ''}${analytics.predictionVsObservedDelta} NAQI`
              : 'N/A'}
          </p>
          <span className="block text-[11px] text-slate-400">
            {effectivePrediction.canPredict ? effectivePrediction.trendDirection.replace(/_/g, ' ') : 'Forecast unavailable'}
          </span>
        </div>
      </div>

      {/* Analytics Charts + Report Customisation Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Customisation Panel */}
        <div className="bw-glass-card rounded-2xl border border-slate-700/60 p-5 space-y-4 lg:col-span-5">
          <h2 className="font-display text-base font-bold text-white">
            Customize PDF Report
          </h2>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="rep-city" className="mb-1 block text-xs font-medium text-slate-300">
                City
              </label>
              <select
                id="rep-city"
                value={reportCityId}
                onChange={(e) => setReportCityId(e.target.value)}
                className="min-h-[38px] w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
              >
                {DEMO_LOCATIONS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.city} ({c.state})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="rep-period" className="mb-1 block text-xs font-medium text-slate-300">
                Report Period
              </label>
              <select
                id="rep-period"
                value={reportPeriod}
                onChange={(e) =>
                  setReportPeriod(
                    e.target.value as 'active_24h' | 'historical_7d' | 'simulated_demo'
                  )
                }
                className="min-h-[38px] w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
              >
                <option value="active_24h">Live Verified (24h)</option>
                <option value="historical_7d">Historical Verified (7 Days)</option>
                <option value="simulated_demo">Simulated Demo Snapshot</option>
              </select>
            </div>
          </div>

          <div className="space-y-2 border-t border-slate-800 pt-3">
            <span className="block text-xs font-semibold text-slate-200">
              Included Sections
            </span>
            <div className="grid grid-cols-1 gap-2">
              {(Object.keys(SECTION_LABELS) as ReportSectionKey[]).map((key) => (
                <label
                  key={key}
                  className="flex items-center gap-2.5 text-xs text-slate-300 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={sections[key]}
                    onChange={() => toggleSection(key)}
                    className="accent-emerald-400"
                  />
                  <span>{SECTION_LABELS[key]}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="border-t border-slate-800 pt-3">
            <label className="flex items-center gap-2.5 text-xs font-medium text-cyan-200 cursor-pointer">
              <input
                type="checkbox"
                checked={includeCharts}
                onChange={(e) => setIncludeCharts(e.target.checked)}
                className="accent-cyan-400"
              />
              <span>Include vector hourly NAQI chart inside PDF</span>
            </label>
          </div>
        </div>

        {/* Right: Analytics Charts */}
        <div className="bw-glass-card rounded-2xl border border-slate-700/60 p-5 space-y-5 lg:col-span-7">
          <div>
            <h2 className="font-display text-base font-bold text-white flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-cyan-400" aria-hidden="true" />
              <span>Category Distribution &amp; Pollutant Breakdown ({targetCity.city})</span>
            </h2>
            <p className="text-xs text-slate-400">
              Calculated strictly from {analytics.validHourlyCount} valid compatible hourly records.
            </p>
          </div>

          {analytics.categoryDistribution.length > 0 ? (
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={analytics.categoryDistribution}
                  margin={{ top: 8, right: 12, left: -14, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                  <XAxis dataKey="label" stroke="#64748b" tick={{ fill: '#cbd5e1', fontSize: 11 }} />
                  <YAxis stroke="#64748b" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      border: '1px solid #334155',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                    formatter={(val: unknown, _n, item) => {
                      const row = item?.payload as { percent?: number } | undefined;
                      return [`${val} hours (${row?.percent ?? 0}%)`, 'Duration'];
                    }}
                  />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                    {analytics.categoryDistribution.map((entry) => (
                      <Cell key={entry.key} fill={entry.accentHex} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-700 p-8 text-center text-xs text-slate-400">
              No valid hourly records available to chart category distribution.
            </div>
          )}

          {/* Pollutant Sub-Index Comparison */}
          {effectiveBundle.pollutants.length > 0 && (
            <div className="border-t border-slate-800 pt-4">
              <p className="mb-2 text-xs font-semibold text-slate-300">
                Pollutant Sub-Index Comparison (CPCB NAQI)
              </p>
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={effectiveBundle.pollutants}
                    margin={{ top: 6, right: 12, left: -14, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                    <XAxis dataKey="symbol" stroke="#64748b" tick={{ fill: '#cbd5e1', fontSize: 11 }} />
                    <YAxis stroke="#64748b" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        border: '1px solid #334155',
                        borderRadius: '10px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="subIndexAqi" name="Sub-Index" fill="#34d399" radius={[5, 5, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Inline Report Preview */}
      {showPreview && (
        <div className="bw-surface-gradient rounded-2xl border border-cyan-400/25 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div>
              <span className="font-mono text-xs text-emerald-300">A4 Report Preview</span>
              <h3 className="font-display text-lg font-bold text-white">
                BreatheWise AI Environmental Report — {targetCity.city}
              </h3>
            </div>
            <span className="font-mono text-xs text-slate-400">{periodLabel}</span>
          </div>

          {!isVerified && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-400/35 bg-amber-500/10 p-3 text-xs text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                PDF Banner will state: SIMULATED DEMONSTRATION DATA (NOT LIVE TELEMETRY).
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 text-xs md:grid-cols-2">
            {sections.overview_location && (
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 space-y-1">
                <strong className="text-white">Executive Summary</strong>
                <p className="text-slate-300">
                  CPCB NAQI {effectiveBundle.aqi} ({getAqiCategory(effectiveBundle.aqi).label}) · Dominant {effectiveBundle.dominantPollutant} · {targetCity.coordinatesLabel}
                </p>
              </div>
            )}
            {sections.weather && (
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 space-y-1">
                <strong className="text-white">Weather Context</strong>
                <p className="text-slate-300">
                  {effectiveBundle.weather.tempC}°C · {effectiveBundle.weather.humidityPct}% RH · Wind {effectiveBundle.weather.windKmh} km/h {effectiveBundle.weather.windDirection}
                </p>
              </div>
            )}
            {sections.ai_planner && (
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 space-y-1">
                <strong className="text-white">AI Planner Activities ({plannerActivities.length})</strong>
                <p className="text-slate-300">
                  {plannerActivities.map((a) => `${a.timeSlot} ${a.title}`).join(' · ') || 'None'}
                </p>
              </div>
            )}
            {sections.aqi_prediction && (
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 space-y-1">
                <strong className="text-white">Prediction Section</strong>
                <p className="text-slate-300">
                  {effectivePrediction.canPredict
                    ? `${effectivePrediction.modelType}: ${effectivePrediction.predictedLowAqi}–${effectivePrediction.predictedPeakAqi} NAQI (+${effectivePrediction.horizonHours}h)`
                    : effectivePrediction.insufficiencyReason}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
