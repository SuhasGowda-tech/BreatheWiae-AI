import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Calculator,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  Clock,
  CloudRain,
  Compass,
  Database,
  Droplets,
  Factory,
  Gauge,
  Hammer,
  History,
  Info,
  Loader2,
  MapPin,
  Radio,
  RefreshCw,
  ShieldAlert,
  SlidersHorizontal,
  Sun,
  Thermometer,
  TrafficCone,
  Wind,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  DEMO_LOCATIONS,
  ORDERED_AQI_TIERS,
  SIMULATION_SCENARIOS,
  getAqiCategory,
} from '../data/demoAirQualityData';
import {
  DailyPoint,
  DataModeId,
  DataProvenance,
  HourlyPoint,
  PollutantKey,
  PollutantReading,
  ScenarioId,
  UrbanLocationDemo,
  WeatherSnapshot,
} from '../types/airQuality';
import {
  CPCB_POLLUTANT_SPECS,
  calculateCpcbAqi,
  getCpcbCategoryColorHex,
} from '../utils/cpcbAqi';

interface AirQualityDashboardProps {
  selectedCity: UrbanLocationDemo;
  dataMode: DataModeId;
  onChangeDataMode: (mode: DataModeId) => void;
  scenarioConditionId: ScenarioId;
  onSelectCondition: (id: ScenarioId) => void;
  onSelectCity: (city: UrbanLocationDemo) => void;
  aqi: number;
  dominantPollutant: string;
  pollutants: PollutantReading[];
  hourlyTrend: HourlyPoint[];
  weeklyForecast: DailyPoint[];
  weather: WeatherSnapshot;
  weatherSource: string | null;
  provenance: DataProvenance;
  aqLoading: boolean;
  aqError: string | null;
  onRefreshLive: () => void;
  lastUpdatedLabel: string;
  onNavigateTab: (tab: 'map' | 'planner' | 'simulator' | 'understand') => void;
}

function AqiArcGauge({ aqi }: { aqi: number }) {
  const category = getAqiCategory(aqi);
  const clamped = Math.min(500, Math.max(0, aqi));
  const ratio = clamped / 500;

  // Semi-circle gauge geometry
  const cx = 130;
  const cy = 115;
  const radius = 88;
  const startAngle = Math.PI;
  const endAngle = 0;
  const currentAngle = startAngle - ratio * Math.PI;

  const arcPoint = (angle: number, r = radius) => ({
    x: cx + r * Math.cos(angle),
    y: cy - r * Math.sin(angle),
  });

  const startPt = arcPoint(startAngle);
  const endPt = arcPoint(endAngle);
  const needlePt = arcPoint(currentAngle, radius);
  const innerNeedle = arcPoint(currentAngle, radius - 14);
  const largeArc = 0;

  return (
    <div className="flex flex-col items-center">
      <svg
        viewBox="0 0 260 142"
        className="w-full max-w-[260px]"
        role="img"
        aria-label={`CPCB NAQI Arc Gauge showing ${aqi}, category ${category.label}`}
      >
        <defs>
          <linearGradient id="cpcbArcGradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#22c55e" />
            <stop offset="20%" stopColor="#34d399" />
            <stop offset="40%" stopColor="#eab308" />
            <stop offset="60%" stopColor="#f97316" />
            <stop offset="80%" stopColor="#ef4444" />
            <stop offset="100%" stopColor="#e11d48" />
          </linearGradient>
        </defs>

        {/* Background track */}
        <path
          d={`M ${startPt.x} ${startPt.y} A ${radius} ${radius} 0 0 1 ${endPt.x} ${endPt.y}`}
          fill="none"
          stroke="rgba(148, 163, 184, 0.16)"
          strokeWidth="16"
          strokeLinecap="round"
        />

        {/* Colored full CPCB spectrum track */}
        <path
          d={`M ${startPt.x} ${startPt.y} A ${radius} ${radius} 0 0 1 ${endPt.x} ${endPt.y}`}
          fill="none"
          stroke="url(#cpcbArcGradient)"
          strokeOpacity="0.28"
          strokeWidth="16"
          strokeLinecap="round"
        />

        {/* Active value arc */}
        <path
          d={`M ${startPt.x} ${startPt.y} A ${radius} ${radius} 0 ${largeArc} 1 ${needlePt.x} ${needlePt.y}`}
          fill="none"
          stroke={category.accentHex}
          strokeWidth="16"
          strokeLinecap="round"
        />

        {/* Needle indicator dot */}
        <line
          x1={innerNeedle.x}
          y1={innerNeedle.y}
          x2={needlePt.x}
          y2={needlePt.y}
          stroke="#ffffff"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <circle
          cx={needlePt.x}
          cy={needlePt.y}
          r="5"
          fill="#ffffff"
          stroke={category.accentHex}
          strokeWidth="2.5"
        />

        {/* Center Readout */}
        <text
          x={cx}
          y={cy - 18}
          textAnchor="middle"
          className="fill-white font-mono text-[34px] font-bold tabular-nums"
        >
          {aqi}
        </text>
        <text
          x={cx}
          y={cy + 4}
          textAnchor="middle"
          fill={category.accentHex}
          className="font-display text-[12px] font-bold"
        >
          {category.label}
        </text>

        {/* Scale ends */}
        <text x={startPt.x - 4} y={cy + 20} textAnchor="middle" className="fill-slate-400 font-mono text-[10px]">
          0
        </text>
        <text x={cx} y={18} textAnchor="middle" className="fill-slate-500 font-mono text-[10px]">
          250
        </text>
        <text x={endPt.x + 2} y={cy + 20} textAnchor="middle" className="fill-slate-400 font-mono text-[10px]">
          500
        </text>
      </svg>
    </div>
  );
}

export function AirQualityDashboard({
  selectedCity,
  dataMode,
  onChangeDataMode,
  scenarioConditionId,
  onSelectCondition,
  onSelectCity,
  aqi,
  dominantPollutant,
  pollutants,
  hourlyTrend,
  weeklyForecast,
  weather,
  weatherSource,
  provenance,
  aqLoading,
  aqError,
  onRefreshLive,
  lastUpdatedLabel,
  onNavigateTab,
}: AirQualityDashboardProps) {
  const [pollutantChartMode, setPollutantChartMode] = useState<'subindex' | 'concentration'>('subindex');
  const [calculatorOpen, setCalculatorOpen] = useState(false);
  const [calcInputs, setCalcInputs] = useState<Record<PollutantKey, string>>({
    pm25: String(selectedCity.pollutants.pm25),
    pm10: String(selectedCity.pollutants.pm10),
    no2: String(selectedCity.pollutants.no2),
    so2: String(selectedCity.pollutants.so2),
    co: String(selectedCity.pollutants.co),
    o3: String(selectedCity.pollutants.o3),
  });

  const isLiveVerified = provenance.status === 'live_verified';
  const isHistoricalVerified = provenance.status === 'historical_verified';
  const isVerified = isLiveVerified || isHistoricalVerified;
  const isFallbackDemo = provenance.status === 'fallback_demo';

  const category = getAqiCategory(aqi);
  const isHighPollution = aqi >= 201;

  const sortedHourly = useMemo(
    () => [...hourlyTrend].sort((a, b) => a.aqi - b.aqi),
    [hourlyTrend]
  );
  const cleanestHour = sortedHourly[0];
  const peakHour = sortedHourly[sortedHourly.length - 1];

  // Clean daytime window highlight (06:00-21:00)
  const daytimeCleanest = useMemo(() => {
    const daySlots = hourlyTrend.filter((h) => h.hour24 >= 6 && h.hour24 <= 21);
    return [...daySlots].sort((a, b) => a.aqi - b.aqi)[0] ?? cleanestHour;
  }, [hourlyTrend, cleanestHour]);

  const pollutantChartData = useMemo(
    () =>
      pollutants.map((p) => ({
        symbol: p.symbol,
        name: p.name,
        rawValue: p.value,
        unit: p.unit,
        subIndexAqi: p.subIndexAqi,
        cpcbLimit: p.cpcbLimit,
        fill: getCpcbCategoryColorHex(p.subIndexAqi),
      })),
    [pollutants]
  );

  // Interactive CPCB NAQI Calculator evaluation
  const customCalcResult = useMemo(() => {
    const parsed: Partial<Record<PollutantKey, number | null>> = {};
    (Object.keys(CPCB_POLLUTANT_SPECS) as PollutantKey[]).forEach((k) => {
      const raw = calcInputs[k].trim();
      if (raw === '') {
        parsed[k] = null;
      } else {
        const n = Number(raw);
        parsed[k] = Number.isFinite(n) ? n : -1;
      }
    });
    return calculateCpcbAqi(parsed);
  }, [calcInputs]);

  const contextItems = selectedCity.cityContext
    ? [
        { icon: TrafficCone, title: 'Traffic Influence', text: selectedCity.cityContext.trafficInfluence },
        { icon: Wind, title: 'Road Dust (PM10)', text: selectedCity.cityContext.roadDustInfluence },
        { icon: Hammer, title: 'Construction Activity', text: selectedCity.cityContext.constructionInfluence },
        { icon: Factory, title: 'Industrial & Regional Plumes', text: selectedCity.cityContext.industrialInfluence },
        { icon: CalendarDays, title: 'Seasonal Patterns', text: selectedCity.cityContext.seasonalPattern },
        { icon: CloudRain, title: 'Weather & Dispersion', text: selectedCity.cityContext.weatherInfluence },
      ]
    : [];

  return (
    <div className="space-y-6">
      {/* 1. Hero & Data Transparency Control Strip */}
      <section className="bw-surface-gradient bw-glow-accent rounded-2xl border border-cyan-400/20 p-5 sm:p-6 space-y-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="font-mono text-xs font-semibold text-cyan-300">
              BreatheWise AI · India Air Quality Intelligence
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl lg:text-4xl">
              Plan Your Day, Not Just Your AQI.
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-slate-300">
              Inspect CPCB NAQI patterns, understand what drives hourly pollution swings across Indian cities, and adjust your schedule or commute with transparent trade-offs.
            </p>
          </div>

          {/* Data Mode Selector + Refresh Control */}
          <div className="flex flex-col gap-1.5 shrink-0">
            <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
              Data Source &amp; Mode Transparency
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label="Select Air Quality Data Mode"
                className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-700/80 bg-slate-950/80 p-1"
              >
                {(
                  [
                    { id: 'verified_live', label: 'Verified Live' },
                    { id: 'verified_historical', label: 'Verified Historical' },
                    { id: 'simulated_demo', label: 'Simulated Demo' },
                  ] as { id: DataModeId; label: string }[]
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onChangeDataMode(m.id)}
                    className={`min-h-[34px] rounded-lg px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      dataMode === m.id
                        ? m.id === 'simulated_demo'
                          ? 'bg-amber-400 text-slate-950'
                          : m.id === 'verified_historical'
                          ? 'bg-cyan-400 text-slate-950'
                          : 'bg-emerald-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              {dataMode !== 'simulated_demo' && (
                <button
                  type="button"
                  onClick={onRefreshLive}
                  disabled={aqLoading}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-cyan-400/35 bg-cyan-500/10 px-3 py-2 text-xs font-semibold text-cyan-200 transition-colors hover:bg-cyan-500/20 disabled:opacity-60 whitespace-nowrap cursor-pointer"
                >
                  {aqLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{aqLoading ? 'Fetching...' : 'Refresh'}</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Verified Provenance / Fallback / Demo Transparency Panel */}
        {aqLoading && dataMode !== 'simulated_demo' ? (
          <div
            role="status"
            className="flex items-center gap-3 rounded-xl border border-cyan-400/30 bg-cyan-500/10 px-4 py-3 text-xs text-cyan-100"
          >
            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-cyan-300" aria-hidden="true" />
            <span>
              Fetching {dataMode === 'verified_historical' ? 'past 7-day historical archive' : 'live verified'} air-quality measurements for {selectedCity.city} ({selectedCity.coordinatesLabel}) and validating CPCB 24h/8h averaging windows...
            </span>
          </div>
        ) : isFallbackDemo ? (
          <div
            role="alert"
            className="flex flex-col gap-3 rounded-xl border border-amber-400/40 bg-amber-500/10 p-4 text-xs text-amber-100 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-semibold text-amber-200">
                  Simulated Demo Fallback Active · Verified Feed Temporarily Unavailable
                </p>
                <p className="text-amber-100/90 leading-relaxed">
                  {aqError || 'Live air quality provider did not return valid data.'} Showing clearly labeled simulated demonstration patterns for {selectedCity.city}—never mixed with live readings.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onRefreshLive}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-300 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-200 whitespace-nowrap cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Retry Live Fetch</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeDataMode('simulated_demo')}
                className="rounded-lg border border-amber-400/40 px-3 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/15 whitespace-nowrap cursor-pointer"
              >
                Stay in Demo Mode
              </button>
            </div>
          </div>
        ) : isVerified ? (
          <div
            role="region"
            aria-label="Verified Air Quality Data Provenance"
            className={`rounded-xl border p-4 text-xs space-y-2.5 ${
              isHistoricalVerified
                ? 'border-cyan-400/35 bg-cyan-950/25 text-cyan-100'
                : 'border-emerald-400/35 bg-emerald-950/25 text-emerald-100'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {isHistoricalVerified ? (
                  <History className="h-4 w-4 text-cyan-300 shrink-0" aria-hidden="true" />
                ) : (
                  <Radio className="h-4 w-4 text-emerald-300 shrink-0" aria-hidden="true" />
                )}
                <span
                  className={`font-semibold ${
                    isHistoricalVerified ? 'text-cyan-200' : 'text-emerald-200'
                  }`}
                >
                  {isHistoricalVerified ? 'Historical Verified Data' : 'Live Verified Data'} ·{' '}
                  {provenance.providerName}
                </span>
                {provenance.cacheHit && (
                  <span className="font-mono text-[11px] text-slate-300">
                    (Cached ≤10m)
                  </span>
                )}
              </div>
              <span className="font-mono text-[11px] tabular-nums text-slate-200">
                Observed: {provenance.observedAtDisplay}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2 border-t border-white/10 pt-2.5 text-[11px] text-slate-300 lg:grid-cols-3">
              <div>
                <span className="font-semibold text-white">Location &amp; Station Scope:</span>{' '}
                {provenance.locationLabel} ({provenance.coordinatesLabel})
                {provenance.stationName ? ` · Station: ${provenance.stationName}` : ''}
                {typeof provenance.stationDistanceKm === 'number'
                  ? ` (${provenance.stationDistanceKm} km away)`
                  : ''}
              </div>
              <div>
                <span className="font-semibold text-white">CPCB Averaging Basis:</span>{' '}
                {provenance.averagingNote}
              </div>
              <div>
                <span className="font-semibold text-white">Attribution &amp; Limits:</span>{' '}
                {provenance.attribution} {provenance.limitations}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/25 bg-slate-950/70 px-4 py-2.5 text-xs text-slate-300">
            <div className="flex flex-wrap items-center gap-2">
              <Database className="h-3.5 w-3.5 text-amber-300 shrink-0" aria-hidden="true" />
              <span className="font-semibold text-amber-300">
                Simulated Demonstration Data · Not Live Telemetry
              </span>
              <span className="text-slate-500">·</span>
              <span className="text-slate-400">
                Calculated with official CPCB NAQI breakpoint formulas · Refreshed {lastUpdatedLabel}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onChangeDataMode('verified_live')}
              className="font-semibold text-emerald-300 hover:text-emerald-200 underline cursor-pointer"
            >
              Switch to Verified Live Feed
            </button>
          </div>
        )}

        {/* City Selector & Condition Modifier Row */}
        <div className="grid grid-cols-1 gap-4 border-t border-slate-800 pt-4 lg:grid-cols-12 lg:items-center">
          <div className="flex flex-wrap items-center gap-3 lg:col-span-6">
            <label
              htmlFor="dash-city-select"
              className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300 shrink-0"
            >
              <MapPin className="h-4 w-4" aria-hidden="true" />
              <span>City (12 Presets / Map):</span>
            </label>
            <select
              id="dash-city-select"
              value={selectedCity.id}
              onChange={(e) => {
                const found = DEMO_LOCATIONS.find((c) => c.id === e.target.value);
                if (found) onSelectCity(found);
              }}
              className="min-h-[40px] flex-1 min-w-[210px] rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-medium text-white focus:border-cyan-400/60 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
            >
              {!DEMO_LOCATIONS.some((c) => c.id === selectedCity.id) && (
                <option value={selectedCity.id}>
                  Map Pin: {selectedCity.city} ({selectedCity.coordinatesLabel})
                </option>
              )}
              {DEMO_LOCATIONS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.city} — {c.district}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => onNavigateTab('map')}
              className="min-h-[40px] rounded-xl border border-cyan-400/30 bg-cyan-500/10 px-3 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20 whitespace-nowrap cursor-pointer"
            >
              Pick on India Map
            </button>
          </div>

          <div className="flex flex-col items-start gap-1 lg:col-span-6 lg:items-end">
            <div className="flex flex-wrap items-center gap-2">
              <SlidersHorizontal className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              <div
                role="group"
                aria-label="Condition simulation preset"
                className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-700/80 bg-slate-950 p-1"
              >
                {SIMULATION_SCENARIOS.map((cond) => (
                  <button
                    key={cond.id}
                    type="button"
                    onClick={() => onSelectCondition(cond.id)}
                    className={`min-h-[32px] rounded-lg px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      dataMode === 'simulated_demo' && scenarioConditionId === cond.id
                        ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/35'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {cond.label}
                  </button>
                ))}
              </div>
            </div>
            {dataMode !== 'simulated_demo' && (
              <span className="text-[10px] text-slate-400">
                Selecting a preset switches to Simulated Demo mode so verified readings stay unaltered.
              </span>
            )}
          </div>
        </div>
      </section>

      {/* High-Pollution Precautionary Advisory Banner (NAQI >= 201) */}
      {isHighPollution && (
        <section
          role="alert"
          aria-label="High pollution precautionary guidance"
          className="rounded-2xl border border-orange-400/40 bg-gradient-to-r from-orange-950/60 via-rose-950/40 to-slate-950 p-4 sm:p-5"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-orange-400/40 bg-orange-500/20 text-orange-300">
                <ShieldAlert className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="font-mono text-xs font-bold uppercase tracking-wider text-orange-300">
                  High-Pollution Advisory · CPCB {category.label} ({aqi})
                </p>
                <p className="mt-1 text-sm text-slate-100">
                  {category.description} Consider moving vigorous outdoor exercise indoors, wearing a snug N95/FFP2 respirator near busy roads, and closing street-facing windows during peak traffic hours.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('planner')}
              className="shrink-0 rounded-xl bg-orange-400 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-orange-300 whitespace-nowrap cursor-pointer"
            >
              Adjust My Schedule
            </button>
          </div>
        </section>
      )}

      {/* 2. Air Quality Overview + SVG AQI Arc Gauge + Weather Snapshot */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Primary AQI Gauge & City Snapshot */}
        <article className="bw-glass-card rounded-2xl border border-slate-700/60 p-5 sm:p-6 lg:col-span-5 flex flex-col justify-between space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="font-mono text-[11px] uppercase tracking-wider text-cyan-300">
                Active Location Overview
              </span>
              <h2 className="mt-1 font-display text-xl font-bold text-white">
                {selectedCity.city}
              </h2>
              <p className="text-xs text-slate-400">
                {selectedCity.district}, {selectedCity.state}
              </p>
              <p className="mt-1 font-mono text-[11px] tabular-nums text-slate-400">
                {selectedCity.coordinatesLabel}
              </p>
            </div>
            <span
              className={`rounded-lg border px-2.5 py-1 font-mono text-xs font-bold ${category.borderClass} ${category.surfaceClass} ${category.textClass}`}
            >
              {category.shortLabel}
            </span>
          </div>

          <AqiArcGauge aqi={aqi} />

          <div className="grid grid-cols-2 gap-3 border-t border-slate-800 pt-4 text-xs">
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
              <span className="block text-[11px] text-slate-400">Dominant Pollutant</span>
              <span className="mt-0.5 block font-mono text-base font-bold text-emerald-300">
                {dominantPollutant}
              </span>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
              <span className="block text-[11px] text-slate-400">Best Daytime Window</span>
              <span className="mt-0.5 block font-mono text-base font-bold tabular-nums text-cyan-300">
                {daytimeCleanest?.hourLabel} (NAQI {daytimeCleanest?.aqi})
              </span>
            </div>
          </div>

          <p className="text-xs leading-relaxed text-slate-300">
            {category.everydayExample}
          </p>
        </article>

        {/* Right: Weather Conditions + Quick Action Pathways */}
        <div className="lg:col-span-7 flex flex-col justify-between gap-6">
          <article className="bw-glass-card rounded-2xl border border-slate-700/60 p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Gauge className="h-4 w-4 text-cyan-300" aria-hidden="true" />
                <h2 className="font-display text-lg font-bold text-white">
                  {weatherSource
                    ? 'Local Weather & Dispersion Context'
                    : 'Simulated Local Weather & Dispersion Context'}
                </h2>
              </div>
              <span className="font-mono text-[11px] text-slate-400">
                {weatherSource ? weatherSource : `Demo Snapshot · ${lastUpdatedLabel}`}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
                <div className="flex items-center gap-1.5 text-xs text-slate-400">
                  <Thermometer className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                  <span>Temperature</span>
                </div>
                <p className="mt-1 font-mono text-xl font-bold tabular-nums text-white">
                  {weather.tempC}°C
                </p>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
                <div className="flex items-center gap-1.5 text-xs text-slate-400">
                  <Droplets className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
                  <span>Humidity</span>
                </div>
                <p className="mt-1 font-mono text-xl font-bold tabular-nums text-white">
                  {weather.humidityPct}%
                </p>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
                <div className="flex items-center gap-1.5 text-xs text-slate-400">
                  <Wind className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                  <span>Wind</span>
                </div>
                <p className="mt-1 font-mono text-xl font-bold tabular-nums text-white">
                  {weather.windKmh}{' '}
                  <span className="text-xs font-normal text-slate-400">
                    km/h {weather.windDirection}
                  </span>
                </p>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
                <div className="flex items-center gap-1.5 text-xs text-slate-400">
                  <Compass className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
                  <span>Pressure</span>
                </div>
                <p className="mt-1 font-mono text-xl font-bold tabular-nums text-white">
                  {weather.pressureHpa}{' '}
                  <span className="text-xs font-normal text-slate-400">hPa</span>
                </p>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
                <div className="flex items-center gap-1.5 text-xs text-slate-400">
                  <Sun className="h-3.5 w-3.5 text-yellow-300" aria-hidden="true" />
                  <span>UV Index</span>
                </div>
                <p className="mt-1 font-mono text-xl font-bold tabular-nums text-white">
                  {weather.uvIndex}
                </p>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
                <div className="flex items-center gap-1.5 text-xs text-slate-400">
                  <Clock className="h-3.5 w-3.5 text-rose-300" aria-hidden="true" />
                  <span>{isVerified ? 'Peak Slot Today' : 'Peak Demo Hour'}</span>
                </div>
                <p className="mt-1 font-mono text-base font-bold tabular-nums text-white">
                  {peakHour?.hourLabel} ({peakHour?.aqi})
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-400">
              {isVerified ? `${provenance.providerName} · ${provenance.observedAtDisplay}` : selectedCity.stationNote}
            </p>
          </article>

          {/* Action Shortcuts to Core Workflows */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => onNavigateTab('planner')}
              className="bw-glass-card rounded-2xl border border-emerald-400/25 p-4 text-left transition-colors hover:border-emerald-400/55 cursor-pointer"
            >
              <span className="font-mono text-[11px] font-semibold text-emerald-300">
                AI Daily Planner
              </span>
              <p className="mt-1 font-display text-sm font-bold text-white">
                Optimize Today&apos;s Activities →
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Test college commute, exercise &amp; errands against {selectedCity.city}&apos;s 24h pattern.
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('simulator')}
              className="bw-glass-card rounded-2xl border border-cyan-400/25 p-4 text-left transition-colors hover:border-cyan-400/55 cursor-pointer"
            >
              <span className="font-mono text-[11px] font-semibold text-cyan-300">
                Scenario Trade-off Simulator
              </span>
              <p className="mt-1 font-display text-sm font-bold text-white">
                Compare Commute Choices →
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Weigh travel time, convenience &amp; simplified exposure across 6 scenarios.
              </p>
            </button>
          </div>
        </div>
      </section>

      {/* 3. Pollutant Analysis (Raw Concentration vs CPCB Sub-Index + Interactive CPCB Calculator) */}
      <section className="bw-glass-card rounded-2xl border border-slate-700/60 p-5 sm:p-6 space-y-5">
        <div className="flex flex-col gap-3 border-b border-slate-800 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono font-semibold text-emerald-300">
              <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Pollutant Analysis · Official CPCB Sub-Index vs. Raw Concentration</span>
            </div>
            <h2 className="mt-1 font-display text-lg font-bold text-white">
              Major Pollutants in {selectedCity.city}
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Note: Raw concentrations (µg/m³ or mg/m³) differ from normalized CPCB 0–500 sub-index values. Overall NAQI equals the highest sub-index.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div
              role="group"
              aria-label="Pollutant chart metric"
              className="flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-950 p-1"
            >
              <button
                type="button"
                onClick={() => setPollutantChartMode('subindex')}
                className={`min-h-[32px] rounded-lg px-3 py-1 text-xs font-semibold cursor-pointer ${
                  pollutantChartMode === 'subindex'
                    ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/35'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                CPCB Sub-Index (0–500)
              </button>
              <button
                type="button"
                onClick={() => setPollutantChartMode('concentration')}
                className={`min-h-[32px] rounded-lg px-3 py-1 text-xs font-semibold cursor-pointer ${
                  pollutantChartMode === 'concentration'
                    ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/35'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Raw Concentration
              </button>
            </div>

            <button
              type="button"
              onClick={() => setCalculatorOpen((prev) => !prev)}
              aria-expanded={calculatorOpen}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-400/40 cursor-pointer"
            >
              <Calculator className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
              <span>CPCB Formula Lab</span>
              {calculatorOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>

        {/* Pollutant Cards */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {pollutants.map((p) => {
            const subCat = getAqiCategory(p.subIndexAqi);
            const isDominant = p.symbol === dominantPollutant;
            return (
              <article
                key={p.key}
                className={`rounded-xl border p-4 space-y-2.5 ${
                  isDominant
                    ? 'border-cyan-400/45 bg-slate-900/95'
                    : 'border-slate-800 bg-slate-950/75'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-bold text-white">
                        {p.symbol}
                      </span>
                      {isDominant && (
                        <span className="text-[10px] font-mono font-semibold text-cyan-300">
                          · Dominant Driver
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400">{p.name}</p>
                  </div>
                  <div className="text-right">
                    <span className={`font-mono text-xs font-bold tabular-nums ${subCat.textClass}`}>
                      Sub-Index {p.subIndexAqi}
                    </span>
                    <span className="block text-[10px] text-slate-500">{subCat.shortLabel}</span>
                  </div>
                </div>

                <div className="flex items-baseline justify-between border-y border-slate-800/80 py-2">
                  <span className="font-mono text-xl font-bold tabular-nums text-white">
                    {p.value}{' '}
                    <span className="text-xs font-normal text-slate-400">{p.unit}</span>
                  </span>
                  <span className="font-mono text-[11px] text-slate-400">
                    {p.whoPeriod}
                  </span>
                </div>

                <p className="text-xs leading-relaxed text-slate-300">{p.primarySource}</p>
                <p className="text-[11px] leading-relaxed text-emerald-300/90">
                  {p.mitigationTip}
                </p>
              </article>
            );
          })}
        </div>

        {/* Recharts Pollutant Chart */}
        <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
          <p className="mb-3 text-xs font-medium text-slate-300">
            {pollutantChartMode === 'subindex'
              ? 'CPCB NAQI Sub-Index Comparison (0–500 normalized scale — highest bar sets city NAQI)'
              : `${isVerified ? 'Verified' : 'Raw Simulated'} Concentrations (CO in mg/m³, PM/gases in µg/m³)`}
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={pollutantChartData}
                margin={{ top: 10, right: 16, left: 0, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.12)" />
                <XAxis
                  dataKey="symbol"
                  stroke="#94a3b8"
                  tick={{ fill: '#cbd5e1', fontSize: 12 }}
                />
                <YAxis
                  stroke="#94a3b8"
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                  domain={pollutantChartMode === 'subindex' ? [0, 'auto'] : [0, 'auto']}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0b111b',
                    borderColor: 'rgba(56, 189, 248, 0.35)',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#f1f5f9',
                  }}
                  formatter={(value: unknown, _name: unknown, props: { payload?: { unit?: string; subIndexAqi?: number; rawValue?: number } }) => {
                    const p = props?.payload;
                    if (pollutantChartMode === 'subindex') {
                      return [`Sub-Index ${value} (Raw: ${p?.rawValue} ${p?.unit})`, 'CPCB NAQI Sub-Index'];
                    }
                    return [`${value} ${p?.unit || ''} (Sub-Index: ${p?.subIndexAqi})`, 'Raw Concentration'];
                  }}
                />
                <Bar
                  dataKey={pollutantChartMode === 'subindex' ? 'subIndexAqi' : 'rawValue'}
                  radius={[6, 6, 0, 0]}
                >
                  {pollutantChartData.map((entry, idx) => (
                    <Cell
                      key={`cell-${idx}`}
                      fill={pollutantChartMode === 'subindex' ? entry.fill : '#22d3ee'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Interactive CPCB NAQI Formula & Sufficiency Verification Lab */}
        {calculatorOpen && (
          <div className="rounded-xl border border-cyan-400/25 bg-slate-950/85 p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-bold text-white">
                  Interactive CPCB NAQI Formula Calculator
                </h3>
                <p className="text-xs text-slate-400">
                  Test official CPCB linear breakpoints &amp; data-sufficiency validation (requires ≥ 3 valid pollutants including PM2.5 or PM10). Leave fields blank to inspect missing-data handling.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const map = new Map(pollutants.map((p) => [p.key, String(p.value)]));
                  setCalcInputs({
                    pm25: map.get('pm25') ?? '',
                    pm10: map.get('pm10') ?? '',
                    no2: map.get('no2') ?? '',
                    so2: map.get('so2') ?? '',
                    co: map.get('co') ?? '',
                    o3: map.get('o3') ?? '',
                  });
                }}
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-cyan-200 hover:bg-slate-800 cursor-pointer"
              >
                Load Active {selectedCity.city} Values
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {(Object.keys(CPCB_POLLUTANT_SPECS) as PollutantKey[]).map((key) => {
                const spec = CPCB_POLLUTANT_SPECS[key];
                return (
                  <div key={key}>
                    <label
                      htmlFor={`calc-${key}`}
                      className="mb-1 block text-[11px] font-medium text-slate-300"
                    >
                      {spec.symbol} ({spec.unit})
                    </label>
                    <input
                      id={`calc-${key}`}
                      type="number"
                      step={key === 'co' ? '0.1' : '1'}
                      min={0}
                      value={calcInputs[key]}
                      onChange={(e) =>
                        setCalcInputs((prev) => ({ ...prev, [key]: e.target.value }))
                      }
                      placeholder="Blank = missing"
                      className="min-h-[36px] w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 font-mono text-xs tabular-nums text-white"
                    />
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-900/70 px-4 py-3 text-xs">
              {customCalcResult.isSufficient && customCalcResult.aqi !== null ? (
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-slate-300">Computed CPCB NAQI:</span>
                  <span
                    className={`font-mono text-lg font-bold tabular-nums ${
                      getAqiCategory(customCalcResult.aqi).textClass
                    }`}
                  >
                    {customCalcResult.aqi} ({getAqiCategory(customCalcResult.aqi).label})
                  </span>
                  <span className="text-slate-400">
                    · Dominant: <strong className="text-white">{customCalcResult.dominantPollutantSymbol}</strong>
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-amber-300">
                  <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {customCalcResult.validationNote || 'Insufficient or invalid pollutant data.'}
                  </span>
                </div>
              )}
              <span className="font-mono text-[11px] text-slate-400">
                Valid pollutants: {customCalcResult.validPollutantCount}/6
              </span>
            </div>
          </div>
        )}
      </section>

      {/* 4. 24-Hour Hourly AQI Trend & Dynamic 7-Day Weekly Simulated Projection */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* 24-Hour Trend */}
        <article className="bw-glass-card rounded-2xl border border-slate-700/60 p-5 sm:p-6 lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <span className="font-mono text-[11px] font-semibold text-cyan-300">
                {isHistoricalVerified
                  ? 'Verified Past-24h CAMS Archive (00:00 – 23:00 IST)'
                  : isLiveVerified
                  ? 'Verified Past Hours + CAMS Same-Day Model Forecast (IST)'
                  : 'Simulated 24-Hour Diurnal Curve (00:00 – 23:00)'}
              </span>
              <h2 className="mt-0.5 font-display text-lg font-bold text-white">
                Hourly AQI Pattern Across the Day
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Cleanest daytime dispersion window: <strong className="text-emerald-300">{daytimeCleanest?.hourLabel}</strong> (NAQI {daytimeCleanest?.aqi}) · Peak rush/inversion: <strong className="text-orange-300">{peakHour?.hourLabel}</strong> (NAQI {peakHour?.aqi}).
              </p>
            </div>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={hourlyTrend}
                margin={{ top: 10, right: 14, left: -8, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="hourlyAqiFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#22c55e" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.12)" />
                <XAxis
                  dataKey="hourLabel"
                  stroke="#94a3b8"
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                  interval={2}
                />
                <YAxis
                  stroke="#94a3b8"
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                  domain={[0, 'auto']}
                />
                <ReferenceArea
                  x1="12:00"
                  x2="15:00"
                  fill="#22c55e"
                  fillOpacity={0.08}
                  strokeOpacity={0}
                />
                <ReferenceLine y={100} stroke="#34d399" strokeDasharray="4 4" strokeOpacity={0.45} />
                <ReferenceLine y={200} stroke="#f97316" strokeDasharray="4 4" strokeOpacity={0.45} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0b111b',
                    borderColor: 'rgba(56, 189, 248, 0.35)',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#f1f5f9',
                  }}
                  formatter={(value: unknown, _name: unknown, props: { payload?: HourlyPoint }) => {
                    const pt = props?.payload;
                    const cat = getAqiCategory(Number(value));
                    const seriesLabel = isVerified
                      ? pt?.isForecast
                        ? 'CAMS Model Forecast'
                        : 'Verified CAMS Hour'
                      : 'Simulated Hourly Pattern';
                    return [
                      `NAQI ${value} (${cat.shortLabel}) · ${pt?.urbanFactor ?? ''}`,
                      seriesLabel,
                    ];
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="aqi"
                  stroke="#22d3ee"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#hourlyAqiFill)"
                  dot={(dotProps: { cx?: number; cy?: number; payload?: HourlyPoint; index?: number }) => {
                    if (typeof dotProps.cx !== 'number' || typeof dotProps.cy !== 'number' || !dotProps.payload) {
                      return <g key={`empty-${dotProps.index ?? 0}`} />;
                    }
                    const color = getCpcbCategoryColorHex(dotProps.payload.aqi);
                    return (
                      <circle
                        key={`dot-${dotProps.payload.hourLabel}`}
                        cx={dotProps.cx}
                        cy={dotProps.cy}
                        r={3.2}
                        fill={color}
                        stroke="#070b12"
                        strokeWidth={1}
                      />
                    );
                  }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-3 text-[11px] text-slate-400">
            <span className="text-emerald-300 font-medium">
              Shaded band (12:00–15:00): Typical afternoon thermal mixing window
            </span>
            <span>
              Thresholds: 100 Satisfactory · 200 Moderately Polluted
            </span>
          </div>

          <p className="text-[11px] text-slate-400">
            {isVerified
              ? 'Distinction: Hourly points come from Open-Meteo / Copernicus CAMS atmospheric model (not street-level CPCB stations). Past/current hours are observed model estimates; future hours today are CAMS forecasts.'
              : 'Distinction: This 24-hour curve illustrates typical Indian urban morning/evening rush & afternoon dispersion patterns—not a verified meteorological forecast or live hourly sensor stream.'}
          </p>
        </article>

        {/* Dynamic 7-Day Trend */}
        <article className="bw-glass-card rounded-2xl border border-slate-700/60 p-5 sm:p-6 lg:col-span-5 space-y-4">
          <div>
            <span
              className={`font-mono text-[11px] font-semibold ${
                isVerified ? 'text-cyan-300' : 'text-amber-300'
              }`}
            >
              {isHistoricalVerified
                ? 'Verified Past-7-Day Archive (CAMS Reanalysis · CC BY 4.0)'
                : isLiveVerified
                ? '7-Day CAMS Multi-Day Trend (Past 2 Days + 5-Day Forecast)'
                : 'Simulated 7-Day Projection (Demo · Not an Official Forecast)'}
            </span>
            <h2 className="mt-0.5 font-display text-lg font-bold text-white">
              {isHistoricalVerified ? 'Verified Past 7 Days' : 'Weekly Relative Pattern'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              {isVerified
                ? `Span: ${weeklyForecast[0]?.dateLabel} – ${weeklyForecast[weeklyForecast.length - 1]?.dateLabel} · Computed using daily CPCB 24h/8h averaging rules.`
                : `Dates are dynamically generated from today (${weeklyForecast[0]?.dateLabel} – ${weeklyForecast[weeklyForecast.length - 1]?.dateLabel}).`}
            </p>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={weeklyForecast}
                margin={{ top: 10, right: 10, left: -12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.12)" />
                <XAxis
                  dataKey="dayLabel"
                  stroke="#94a3b8"
                  tick={{ fill: '#cbd5e1', fontSize: 11 }}
                />
                <YAxis
                  stroke="#94a3b8"
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                  domain={[0, 'auto']}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0b111b',
                    borderColor: 'rgba(56, 189, 248, 0.35)',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#f1f5f9',
                  }}
                  formatter={(value: unknown, _name: unknown, props: { payload?: DailyPoint }) => {
                    const d = props?.payload;
                    return [
                      `NAQI ${value} (Range ${d?.aqiLow}–${d?.aqiHigh}) · ${d?.condition ?? ''}`,
                      `${d?.dayLabel} (${d?.dateLabel})`,
                    ];
                  }}
                />
                <Bar dataKey="aqi" radius={[6, 6, 0, 0]}>
                  {weeklyForecast.map((d, idx) => (
                    <Cell key={idx} fill={getCpcbCategoryColorHex(d.aqi)} />
                  ))}
                </Bar>
                <Line
                  type="monotone"
                  dataKey="aqiHigh"
                  stroke="#94a3b8"
                  strokeWidth={1.5}
                  strokeDasharray="3 3"
                  dot={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400">
            {ORDERED_AQI_TIERS.slice(0, 5).map((t) => (
              <span key={t.key} className={t.textClass}>
                ■ {t.shortLabel}
              </span>
            ))}
          </div>
        </article>
      </section>

      {/* 5. Personalized City Context (General Contextual Explanations) */}
      {contextItems.length > 0 && (
        <section
          aria-labelledby="city-context-section-heading"
          className="bw-glass-card rounded-2xl border border-slate-700/60 p-5 sm:p-6 space-y-4"
        >
          <div className="flex flex-col gap-2 border-b border-slate-800 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <span className="font-mono text-[11px] font-semibold text-emerald-300">
                General Contextual Explanations · Educational City Profile
              </span>
              <h2
                id="city-context-section-heading"
                className="mt-0.5 font-display text-lg font-bold text-white"
              >
                What Typically Influences Air Quality in {selectedCity.city}
              </h2>
            </div>
            <span className="text-xs text-slate-400">
              General urban patterns — not real-time local emission sensors
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {contextItems.map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.title}
                  className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 space-y-2"
                >
                  <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300">
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{item.title}</span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-300">{item.text}</p>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
