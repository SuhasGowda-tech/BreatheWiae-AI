import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Clock,
  Loader2,
  Minus,
  ShieldAlert,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { getAqiCategory } from '../data/demoAirQualityData';
import {
  DataProvenance,
  HourlyPoint,
  PollutantReading,
  PollutionPredictionResult,
  PredictionAiExplanation,
  PredictionHorizonHours,
  UrbanLocationDemo,
  WeatherSnapshot,
} from '../types/airQuality';
import { generatePollutionPrediction } from '../utils/predictionEngine';

interface AqiTrendIntelligenceProps {
  selectedCity: UrbanLocationDemo;
  hourlyTrend: HourlyPoint[];
  pollutants: PollutantReading[];
  weather: WeatherSnapshot;
  provenance: DataProvenance;
  onSyncPrediction?: (prediction: PollutionPredictionResult) => void;
}

export function AqiTrendIntelligence({
  selectedCity,
  hourlyTrend,
  pollutants,
  weather,
  provenance,
  onSyncPrediction,
}: AqiTrendIntelligenceProps) {
  const [horizonHours, setHorizonHours] = useState<PredictionHorizonHours>(12);
  const [rainfallInput, setRainfallInput] = useState<string>('0');
  const [aiExplain, setAiExplain] = useState<PredictionAiExplanation | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const parsedRain = Number(rainfallInput);
  const rainfallMm =
    Number.isFinite(parsedRain) && parsedRain >= 0 && parsedRain <= 200 ? parsedRain : null;

  const prediction = useMemo(
    () =>
      generatePollutionPrediction({
        cityLabel: `${selectedCity.city}, ${selectedCity.state}`,
        hourlyTrend,
        pollutants,
        weather,
        rainfallMm,
        provenance,
        horizonHours,
      }),
    [selectedCity.city, selectedCity.state, hourlyTrend, pollutants, weather, rainfallMm, provenance, horizonHours]
  );

  useEffect(() => {
    onSyncPrediction?.(prediction);
  }, [prediction, onSyncPrediction]);

  useEffect(() => {
    setAiExplain(null);
    setAiError(null);
  }, [selectedCity.id, horizonHours, provenance.status, provenance.observedAtIso]);

  // Build stacked band data for Recharts Area uncertainty band [aqiLow, aqiHigh]
  const chartSeries = useMemo(() => {
    return prediction.series.map((pt) => {
      const hasBand = pt.aqiLow !== null && pt.aqiHigh !== null;
      return {
        ...pt,
        bandBase: hasBand ? pt.aqiLow : null,
        bandSpread:
          hasBand && pt.aqiLow !== null && pt.aqiHigh !== null
            ? Math.max(0, pt.aqiHigh - pt.aqiLow)
            : null,
      };
    });
  }, [prediction.series]);

  const pollutantTrendSeries = useMemo(() => {
    return hourlyTrend
      .filter((h) => Number.isFinite(h.aqi) && h.aqi > 0)
      .slice(-18)
      .map((h) => ({
        hourLabel: h.hourLabel,
        pm25: Number.isFinite(h.pm25) ? h.pm25 : null,
        o3: Number.isFinite(h.o3) ? h.o3 : null,
      }));
  }, [hourlyTrend]);

  const handleExplainWithGemini = async () => {
    if (!prediction.canPredict) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await fetch('/api/prediction-explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(prediction),
      });
      const data = (await res.json()) as PredictionAiExplanation & { error?: string };
      if (!res.ok || !data.trendExplanation) {
        throw new Error(data.error || 'Unable to generate AI prediction explanation.');
      }
      setAiExplain(data);
    } catch (err: unknown) {
      setAiError(err instanceof Error ? err.message : 'Failed to reach AI Prediction Explainer.');
    } finally {
      setAiLoading(false);
    }
  };

  const trendMeta =
    prediction.trendDirection === 'increasing'
      ? {
          label: 'Increasing Trend',
          toneClass: 'text-rose-300',
          Icon: ArrowUpRight,
        }
      : prediction.trendDirection === 'decreasing'
      ? {
          label: 'Decreasing Trend',
          toneClass: 'text-emerald-300',
          Icon: ArrowDownRight,
        }
      : prediction.trendDirection === 'relatively_stable'
      ? {
          label: 'Relatively Stable',
          toneClass: 'text-cyan-300',
          Icon: Minus,
        }
      : {
          label: 'Insufficient Data',
          toneClass: 'text-amber-300',
          Icon: AlertTriangle,
        };

  const TrendIcon = trendMeta.Icon;

  return (
    <section
      id="aqi-trend-intelligence"
      aria-labelledby="trend-intel-heading"
      className="space-y-6"
    >
      {/* Header & Controls */}
      <div className="bw-surface-gradient rounded-2xl border border-emerald-400/20 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono font-semibold text-emerald-300">
              <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
              <span>AQI Trend Intelligence · Statistical Baseline Engine</span>
            </div>
            <h1
              id="trend-intel-heading"
              className="mt-1 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl"
            >
              Short-Term AQI Trend Prediction for {selectedCity.city}
            </h1>
            <p className="mt-1.5 max-w-3xl text-sm text-slate-300">
              Transparent statistical forecasting computed from validated hourly observations, PM2.5 momentum, wind speed, temperature, humidity, and optional rainfall. Never replaces official forecasts or invents missing data.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => void handleExplainWithGemini()}
              disabled={aiLoading || !prediction.canPredict}
              className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
            >
              {aiLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{aiLoading ? 'Explaining Trend...' : 'Explain Trend with Gemini AI'}</span>
            </button>
          </div>
        </div>

        {/* Horizon, Rainfall & Provenance */}
        <div className="grid grid-cols-1 gap-4 border-t border-slate-800/80 pt-4 lg:grid-cols-12 lg:items-center">
          <div className="text-xs text-slate-300 lg:col-span-7">
            <span
              className={`font-mono font-semibold ${
                prediction.isSimulatedOnly ? 'text-amber-300' : 'text-emerald-300'
              }`}
            >
              {prediction.isSimulatedOnly
                ? 'Simulated Demo Projection (Not Official Forecast)'
                : 'Verified Statistical Baseline Forecast'}
            </span>
            {' · '}
            <span>{prediction.dataSourceLabel}</span>
            {' · '}
            <span className="text-slate-400">Updated {prediction.generatedAtDisplay}</span>
          </div>

          <div className="flex flex-wrap items-center gap-3 lg:col-span-5 lg:justify-end text-xs">
            <div className="flex items-center gap-1.5">
              <span className="text-slate-400">Horizon:</span>
              {([6, 12, 24] as PredictionHorizonHours[]).map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => setHorizonHours(h)}
                  className={`min-h-[34px] rounded-lg px-2.5 py-1 font-mono text-xs font-semibold cursor-pointer ${
                    horizonHours === h
                      ? 'bg-cyan-500/20 border border-cyan-400/50 text-cyan-200'
                      : 'border border-slate-700 bg-slate-900 text-slate-300 hover:text-white'
                  }`}
                >
                  +{h}h
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <label htmlFor="pred-rain" className="text-slate-400">
                Rain (mm):
              </label>
              <input
                id="pred-rain"
                type="number"
                min={0}
                max={200}
                step={0.5}
                value={rainfallInput}
                onChange={(e) => setRainfallInput(e.target.value)}
                className="min-h-[34px] w-20 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-xs tabular-nums text-white"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Simulated warning */}
      {prediction.isSimulatedOnly && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-400/35 bg-amber-500/10 p-4 text-xs text-amber-100">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
          <span>
            Active source is Simulated Demo data. The projection shown below applies the statistical baseline to simulated diurnal curves for educational illustration only — never treat demo curves as historical observations or official forecasts.
          </span>
        </div>
      )}

      {/* Insufficient Data Guard */}
      {!prediction.canPredict ? (
        <div
          role="status"
          className="bw-glass-card rounded-2xl border border-amber-400/35 p-6 space-y-2"
        >
          <h2 className="font-display text-base font-bold text-amber-300 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            <span>Prediction Unavailable — Insufficient Valid Observations</span>
          </h2>
          <p className="text-sm text-slate-300">{prediction.insufficiencyReason}</p>
        </div>
      ) : (
        <>
          {/* KPI Summary Strip */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="bw-glass-card rounded-2xl border border-slate-700/60 p-4 space-y-1">
              <span className="text-xs text-slate-400">Latest Valid Reading</span>
              <p className="font-mono text-2xl font-bold tabular-nums text-white">
                NAQI {prediction.currentObservedAqi}
              </p>
              <span className="block text-[11px] text-slate-400">
                Observed {prediction.observedAtDisplay}
              </span>
            </div>

            <div className="bw-glass-card rounded-2xl border border-slate-700/60 p-4 space-y-1">
              <span className="text-xs text-slate-400">Trend Direction (+{horizonHours}h)</span>
              <p className={`font-display text-lg font-bold flex items-center gap-1.5 ${trendMeta.toneClass}`}>
                <TrendIcon className="h-5 w-5" aria-hidden="true" />
                <span>{trendMeta.label}</span>
              </p>
              <span className="block text-[11px] text-slate-400">
                End Category: {prediction.predictedCategoryLabel}
              </span>
            </div>

            <div className="bw-glass-card rounded-2xl border border-slate-700/60 p-4 space-y-1">
              <span className="text-xs text-slate-400">Projected Range (+{horizonHours}h)</span>
              <p className="font-mono text-2xl font-bold tabular-nums text-cyan-300">
                {prediction.predictedLowAqi}–{prediction.predictedPeakAqi}
              </p>
              <span className="block text-[11px] text-slate-400">
                Uncertainty Band: ±{prediction.uncertaintyHalfWidth} NAQI (MAD-based)
              </span>
            </div>

            <div className="bw-glass-card rounded-2xl border border-slate-700/60 p-4 space-y-1">
              <span className="text-xs text-slate-400">Data Coverage</span>
              <p className="font-mono text-2xl font-bold tabular-nums text-emerald-300">
                {prediction.validObservationCount} hrs
              </p>
              <span className="block text-[11px] text-slate-400">
                {prediction.missingObservationCount} skipped/missing · No fake accuracy %
              </span>
            </div>
          </div>

          {/* Charts Grid */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Observed vs Predicted with Uncertainty Band */}
            <div className="bw-glass-card rounded-2xl border border-slate-700/60 p-5 space-y-3 lg:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-bold text-white">
                    Observed History vs. Predicted AQI (+{horizonHours}h)
                  </h2>
                  <p className="text-xs text-slate-400">
                    Solid cyan = observed NAQI · Dashed emerald = predicted baseline · Shaded area = uncertainty band
                  </p>
                </div>
                <span className="font-mono text-[11px] text-slate-300">
                  {prediction.modelType}
                </span>
              </div>

              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={chartSeries} margin={{ top: 10, right: 12, left: -14, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis
                      dataKey="label"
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
                      formatter={(val: unknown, name: unknown) => {
                        if (name === 'bandBase' || name === 'bandSpread') return [null, null];
                        if (val === null || val === undefined) return ['—', String(name)];
                        return [
                          `${val} NAQI (${getAqiCategory(Number(val)).shortLabel})`,
                          String(name),
                        ];
                      }}
                    />
                    {/* Shaded Uncertainty Interval */}
                    <Area
                      type="monotone"
                      dataKey="bandBase"
                      stackId="uncertainty"
                      stroke="none"
                      fill="transparent"
                      isAnimationActive={false}
                    />
                    <Area
                      type="monotone"
                      dataKey="bandSpread"
                      stackId="uncertainty"
                      stroke="none"
                      fill="#10b981"
                      fillOpacity={0.18}
                      isAnimationActive={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="observedAqi"
                      name="Observed NAQI"
                      stroke="#22d3ee"
                      strokeWidth={2.5}
                      dot={{ r: 2.5 }}
                      connectNulls={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="predictedAqi"
                      name="Predicted NAQI"
                      stroke="#34d399"
                      strokeWidth={2.5}
                      strokeDasharray="6 4"
                      dot={{ r: 2.5 }}
                      connectNulls={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Model Transparency & Drivers */}
            <div className="bw-glass-card rounded-2xl border border-slate-700/60 p-5 space-y-4 lg:col-span-4">
              <h2 className="font-display text-base font-bold text-white flex items-center gap-2">
                <Activity className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                <span>Model Drivers &amp; Confidence</span>
              </h2>

              <div className="space-y-2 text-xs">
                <p className="text-slate-300">
                  <strong className="text-white">Model:</strong> {prediction.modelType}
                </p>
                <p className="text-slate-300 flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
                  <span>Generated: {prediction.generatedAtDisplay}</span>
                </p>
              </div>

              <div className="border-t border-slate-800 pt-3">
                <p className="text-xs font-semibold text-cyan-300">Variables Incorporated:</p>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-slate-300">
                  {prediction.variableContributions.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>

              <div className="border-t border-slate-800 pt-3">
                <p className="text-xs font-semibold text-amber-300">Method Limitations:</p>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-slate-400">
                  {prediction.limitations.map((lim, idx) => (
                    <li key={idx}>{lim}</li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Pollutant Trend Chart */}
            <div className="bw-glass-card rounded-2xl border border-slate-700/60 p-5 space-y-3 lg:col-span-12">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-bold text-white">
                  Observed PM2.5 &amp; Ozone (O₃) Hourly Trend (µg/m³)
                </h2>
                <span className="text-xs text-slate-400">Trailing Valid Hours</span>
              </div>
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={pollutantTrendSeries} margin={{ top: 8, right: 12, left: -14, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="hourLabel" stroke="#64748b" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                    <YAxis stroke="#64748b" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        border: '1px solid #334155',
                        borderRadius: '10px',
                        fontSize: '12px',
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="pm25"
                      name="PM2.5 (µg/m³)"
                      stroke="#f97316"
                      strokeWidth={2}
                      dot={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="o3"
                      name="Ozone O₃ (µg/m³)"
                      stroke="#38bdf8"
                      strokeWidth={2}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Explainable AI (XAI) Trend Reasoning Breakdown Card */}
            <div className="bw-glass-card rounded-2xl border border-cyan-400/30 p-5 space-y-4 lg:col-span-12">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-cyan-400/30 bg-cyan-500/15 text-cyan-300">
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="font-display text-base font-bold text-white">
                      Explainable AI (XAI) Trend Reasoning Breakdown
                    </h3>
                    <p className="text-xs text-slate-400">
                      Transparent diagnostic analysis explaining why the projection moves {prediction.trendDirection.replace('_', ' ')}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className={`rounded-lg px-2.5 py-1 font-mono text-xs font-bold uppercase ${trendMeta.toneClass} border border-slate-700 bg-slate-900`}>
                    {trendMeta.label} (+{horizonHours}h)
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 text-xs">
                {/* 1. Trend Direction & Velocity */}
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 space-y-1.5">
                  <span className="font-semibold text-cyan-300 flex items-center gap-1.5">
                    <TrendIcon className="h-3.5 w-3.5" />
                    <span>1. Direction &amp; Rate of Change:</span>
                  </span>
                  <p className="leading-relaxed text-slate-300">
                    The evaluated trend is <strong className="text-white">{trendMeta.label}</strong> from current NAQI <strong className="text-white">{prediction.currentObservedAqi}</strong> toward projected {prediction.predictedNextAqi !== null ? `NAQI ${prediction.predictedNextAqi}` : 'next slot'}. Evaluated across {prediction.validObservationCount} valid trailing hourly observations.
                  </p>
                </div>

                {/* 2. Meteorological & Chemical Drivers */}
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 space-y-1.5">
                  <span className="font-semibold text-emerald-300 flex items-center gap-1.5">
                    <Activity className="h-3.5 w-3.5" />
                    <span>2. Supporting Observations:</span>
                  </span>
                  <p className="leading-relaxed text-slate-300">
                    Driven by trailing particulate momentum (PM2.5 / PM10 ratio), surface wind speed dispersion factors, ambient temperature and humidity layers, plus rainfall washout damping ({rainfallInput} mm recorded).
                  </p>
                </div>

                {/* 3. Historical vs Projected Distinction */}
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 space-y-1.5">
                  <span className="font-semibold text-amber-300 flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5" />
                    <span>3. Observed vs Projected Distinction:</span>
                  </span>
                  <p className="leading-relaxed text-slate-300">
                    Solid cyan line = validated empirical observations. Dashed emerald line = statistical forward curve. No future point is represented as an established ground observation.
                  </p>
                </div>

                {/* 4. Uncertainty & MAD Spread */}
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 space-y-1.5">
                  <span className="font-semibold text-rose-300 flex items-center gap-1.5">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    <span>4. Uncertainty Spread (±{prediction.uncertaintyHalfWidth} NAQI):</span>
                  </span>
                  <p className="leading-relaxed text-slate-300">
                    Uncertainty band is scaled via Median Absolute Deviation (MAD) of historical hourly errors, widening as projection horizon extends to +{horizonHours}h. We explicitly avoid fake precision percentages.
                  </p>
                </div>

                {/* 5. Spatial & Data-Source Limitations */}
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 space-y-1.5 lg:col-span-2">
                  <span className="font-semibold text-slate-200 flex items-center gap-1.5">
                    <ShieldAlert className="h-3.5 w-3.5 text-cyan-400" />
                    <span>5. Spatial Grid &amp; Source Limitations:</span>
                  </span>
                  <p className="leading-relaxed text-slate-300">
                    Atmospheric models (Copernicus CAMS) operate on regional grid cells (~11–40 km). While continuous and robust, regional averages may smooth extreme street-level microclimates (such as congested traffic junctions or localized waste burning).
                  </p>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Gemini Explanation */}
      {aiError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-rose-400/35 bg-rose-500/10 p-3 text-xs text-rose-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" aria-hidden="true" />
          <span>{aiError}</span>
        </div>
      )}

      {aiExplain && (
        <div className="bw-surface-gradient rounded-2xl border border-emerald-400/25 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-white">
              Gemini AI Forecast Explanation
            </h3>
            <span className="font-mono text-xs text-emerald-300">
              Explains deterministic outputs — never invents forecast figures
            </span>
          </div>
          <div className="grid grid-cols-1 gap-4 text-xs md:grid-cols-2">
            <div>
              <span className="font-semibold text-cyan-300">Why This Trend Is Projected:</span>
              <p className="mt-1 text-slate-300 leading-relaxed">{aiExplain.trendExplanation}</p>
            </div>
            <div>
              <span className="font-semibold text-emerald-300">Influencing Variables:</span>
              <p className="mt-1 text-slate-300 leading-relaxed">{aiExplain.influencingVariables}</p>
            </div>
            <div>
              <span className="font-semibold text-amber-300">Data Reliability Assessment:</span>
              <p className="mt-1 text-slate-300 leading-relaxed">{aiExplain.reliabilityAssessment}</p>
            </div>
            <div>
              <span className="font-semibold text-slate-200">Forecast Limitations:</span>
              <p className="mt-1 text-slate-300 leading-relaxed">{aiExplain.limitationsNote}</p>
            </div>
          </div>
          <p className="flex items-center gap-1.5 border-t border-slate-800 pt-3 text-[11px] text-slate-400">
            <ShieldAlert className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
            <span>
              Forecasts do not guarantee air-quality safety or diagnose personal health risk.
            </span>
          </p>
        </div>
      )}
    </section>
  );
}
