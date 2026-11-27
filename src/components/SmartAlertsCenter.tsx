import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Bell,
  BellOff,
  CheckCheck,
  Edit3,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { DEMO_LOCATIONS, POLLUTANT_METADATA } from '../data/demoAirQualityData';
import {
  AlertFrequency,
  AlertRulePreference,
  DataProvenance,
  HourlyPoint,
  PollutantKey,
  PollutantReading,
  PollutionPredictionResult,
  SmartAlertItem,
  UrbanLocationDemo,
} from '../types/airQuality';
import { evaluateSmartAlerts } from '../utils/alertEngine';

interface SmartAlertsCenterProps {
  selectedCity: UrbanLocationDemo;
  currentAqi: number;
  pollutants: PollutantReading[];
  hourlyTrend: HourlyPoint[];
  provenance: DataProvenance;
  prediction: PollutionPredictionResult | null;
  onAlertCountChange?: (unreadVerifiedCount: number) => void;
}

const RULES_STORAGE_KEY = 'breathewise_alert_rules_v1';
const ALERTS_STORAGE_KEY = 'breathewise_alert_history_v1';

function buildDefaultRule(city: UrbanLocationDemo): AlertRulePreference {
  return {
    id: 'rule-default-city',
    cityId: city.id,
    cityName: city.city,
    aqiThreshold: 150,
    pollutantKey: 'pm25',
    pollutantThreshold: 60,
    frequency: 'every_check',
    enabled: true,
    categories: {
      threshold: true,
      categoryChange: true,
      trend: true,
      pollutant: true,
      prediction: true,
    },
    createdAtIso: new Date().toISOString(),
  };
}

function loadStoredRules(fallbackCity: UrbanLocationDemo): AlertRulePreference[] {
  try {
    const raw = window.localStorage.getItem(RULES_STORAGE_KEY);
    if (!raw) return [buildDefaultRule(fallbackCity)];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return [buildDefaultRule(fallbackCity)];
    return parsed.filter(
      (r): r is AlertRulePreference =>
        Boolean(r) &&
        typeof r === 'object' &&
        typeof r.id === 'string' &&
        typeof r.cityId === 'string' &&
        typeof r.aqiThreshold === 'number'
    );
  } catch {
    return [buildDefaultRule(fallbackCity)];
  }
}

function loadStoredAlerts(): SmartAlertItem[] {
  try {
    const raw = window.localStorage.getItem(ALERTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, 60);
  } catch {
    return [];
  }
}

export function SmartAlertsCenter({
  selectedCity,
  currentAqi,
  pollutants,
  hourlyTrend,
  provenance,
  prediction,
  onAlertCountChange,
}: SmartAlertsCenterProps) {
  const [rules, setRules] = useState<AlertRulePreference[]>(() =>
    loadStoredRules(selectedCity)
  );
  const [alerts, setAlerts] = useState<SmartAlertItem[]>(() => loadStoredAlerts());
  const [filterMode, setFilterMode] = useState<'active' | 'unread' | 'history'>('active');

  // New / Edit Rule Form State
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [ruleCityId, setRuleCityId] = useState<string>(selectedCity.id);
  const [aqiThreshold, setAqiThreshold] = useState<number>(150);
  const [pollutantKey, setPollutantKey] = useState<PollutantKey>('pm25');
  const [pollutantThreshold, setPollutantThreshold] = useState<number>(60);
  const [frequency, setFrequency] = useState<AlertFrequency>('every_check');
  const [catThreshold, setCatThreshold] = useState(true);
  const [catChange, setCatChange] = useState(true);
  const [catTrend, setCatTrend] = useState(true);
  const [catPollutant, setCatPollutant] = useState(true);
  const [catPrediction, setCatPrediction] = useState(true);

  // Browser notification opt-in (NEVER auto-requested!)
  const [browserPerm, setBrowserPerm] = useState<string>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );
  const [browserOptIn, setBrowserOptIn] = useState(false);

  // Gemini Explanation state
  const [explainingId, setExplainingId] = useState<string | null>(null);
  const [explainError, setExplainError] = useState<string | null>(null);

  const prevAqiByCityRef = useRef<Record<string, number>>({});

  useEffect(() => {
    try {
      window.localStorage.setItem(RULES_STORAGE_KEY, JSON.stringify(rules));
    } catch {
      // Ignore storage quota errors
    }
  }, [rules]);

  useEffect(() => {
    try {
      window.localStorage.setItem(ALERTS_STORAGE_KEY, JSON.stringify(alerts.slice(0, 60)));
    } catch {
      // Ignore storage quota errors
    }
    const unreadVerified = alerts.filter(
      (a) => !a.dismissed && !a.read && !a.isSimulatedPreview
    ).length;
    onAlertCountChange?.(unreadVerified);
  }, [alerts, onAlertCountChange]);

  const isVerified =
    provenance.status === 'live_verified' || provenance.status === 'historical_verified';

  // Evaluate alert rules whenever verified or simulated observations update
  useEffect(() => {
    const prevAqi = prevAqiByCityRef.current[selectedCity.id] ?? null;
    prevAqiByCityRef.current[selectedCity.id] = currentAqi;

    const newAlerts = evaluateSmartAlerts({
      cityId: selectedCity.id,
      cityName: selectedCity.city,
      currentAqi,
      previousAqi: prevAqi,
      pollutants,
      hourlyTrend,
      provenance,
      prediction,
      rules,
      existingAlerts: alerts,
    });

    if (newAlerts.length > 0) {
      setAlerts((prev) => [...newAlerts, ...prev].slice(0, 60));

      // Browser notifications ONLY fire for non-simulated verified alerts when user explicitly opted in
      if (
        browserOptIn &&
        typeof Notification !== 'undefined' &&
        Notification.permission === 'granted'
      ) {
        const realAlerts = newAlerts.filter((a) => !a.isSimulatedPreview);
        if (realAlerts[0]) {
          new Notification(realAlerts[0].title, {
            body: `${realAlerts[0].message} (${realAlerts[0].dataSource})`,
          });
        }
      }
    }
  }, [
    selectedCity.id,
    selectedCity.city,
    currentAqi,
    pollutants,
    hourlyTrend,
    provenance,
    prediction,
    rules,
    browserOptIn,
  ]);

  const handleRequestBrowserPermission = async () => {
    if (typeof Notification === 'undefined') {
      setBrowserPerm('unsupported');
      return;
    }
    const result = await Notification.requestPermission();
    setBrowserPerm(result);
    if (result === 'granted') {
      setBrowserOptIn(true);
    }
  };

  const resetRuleForm = () => {
    setEditingRuleId(null);
    setRuleCityId(selectedCity.id);
    setAqiThreshold(150);
    setPollutantKey('pm25');
    setPollutantThreshold(60);
    setFrequency('every_check');
    setCatThreshold(true);
    setCatChange(true);
    setCatTrend(true);
    setCatPollutant(true);
    setCatPrediction(true);
  };

  const handleSaveRule = (e: React.FormEvent) => {
    e.preventDefault();
    const safeAqi = Math.max(25, Math.min(450, Number(aqiThreshold) || 150));
    const safePoll = Math.max(0.5, Math.min(500, Number(pollutantThreshold) || 60));
    const targetName =
      ruleCityId === 'all'
        ? 'All Cities'
        : DEMO_LOCATIONS.find((c) => c.id === ruleCityId)?.city || selectedCity.city;

    if (editingRuleId) {
      setRules((prev) =>
        prev.map((r) =>
          r.id === editingRuleId
            ? {
                ...r,
                cityId: ruleCityId,
                cityName: targetName,
                aqiThreshold: safeAqi,
                pollutantKey,
                pollutantThreshold: safePoll,
                frequency,
                categories: {
                  threshold: catThreshold,
                  categoryChange: catChange,
                  trend: catTrend,
                  pollutant: catPollutant,
                  prediction: catPrediction,
                },
              }
            : r
        )
      );
    } else {
      const next: AlertRulePreference = {
        id: `rule-${Date.now()}`,
        cityId: ruleCityId,
        cityName: targetName,
        aqiThreshold: safeAqi,
        pollutantKey,
        pollutantThreshold: safePoll,
        frequency,
        enabled: true,
        categories: {
          threshold: catThreshold,
          categoryChange: catChange,
          trend: catTrend,
          pollutant: catPollutant,
          prediction: catPrediction,
        },
        createdAtIso: new Date().toISOString(),
      };
      setRules((prev) => [next, ...prev]);
    }
    resetRuleForm();
  };

  const handleStartEditRule = (r: AlertRulePreference) => {
    setEditingRuleId(r.id);
    setRuleCityId(r.cityId);
    setAqiThreshold(r.aqiThreshold);
    setPollutantKey(r.pollutantKey);
    setPollutantThreshold(r.pollutantThreshold);
    setFrequency(r.frequency);
    setCatThreshold(r.categories.threshold);
    setCatChange(r.categories.categoryChange);
    setCatTrend(r.categories.trend);
    setCatPollutant(r.categories.pollutant);
    setCatPrediction(r.categories.prediction);
  };

  const handleExplainAlert = async (alert: SmartAlertItem) => {
    setExplainingId(alert.id);
    setExplainError(null);
    try {
      const res = await fetch('/api/alert-explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(alert),
      });
      const json = (await res.json()) as { explanation?: string; error?: string };
      if (!res.ok || !json.explanation) {
        throw new Error(json.error || 'Unable to generate AI alert explanation.');
      }
      setAlerts((prev) =>
        prev.map((a) => (a.id === alert.id ? { ...a, aiExplanation: json.explanation } : a))
      );
    } catch (err: unknown) {
      setExplainError(err instanceof Error ? err.message : 'Unable to reach AI Alert Explainer.');
    } finally {
      setExplainingId(null);
    }
  };

  const visibleAlerts = useMemo(() => {
    if (filterMode === 'unread') {
      return alerts.filter((a) => !a.dismissed && !a.read);
    }
    if (filterMode === 'history') {
      return alerts;
    }
    return alerts.filter((a) => !a.dismissed);
  }, [alerts, filterMode]);

  return (
    <section
      id="smart-alerts"
      aria-labelledby="smart-alerts-heading"
      className="space-y-6"
    >
      {/* Header */}
      <div className="bw-surface-gradient rounded-2xl border border-cyan-400/20 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono font-semibold text-cyan-300">
              <Bell className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Air Quality Alerts · Smart Notification Centre</span>
            </div>
            <h1
              id="smart-alerts-heading"
              className="mt-1 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl"
            >
              Custom AQI Thresholds, Trend Alerts &amp; Notifications
            </h1>
            <p className="mt-1.5 max-w-3xl text-sm text-slate-300">
              Configure thresholds by city and pollutant with automatic duplicate-event suppression. Live alerts trigger strictly from verified feeds — simulated demo modes display clearly labeled previews only.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {browserPerm === 'granted' ? (
              <button
                type="button"
                onClick={() => setBrowserOptIn((v) => !v)}
                className={`inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl border px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                  browserOptIn
                    ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200'
                    : 'border-slate-600 bg-slate-900 text-slate-300'
                }`}
              >
                {browserOptIn ? (
                  <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <BellOff className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{browserOptIn ? 'Browser Alerts Enabled' : 'Browser Alerts Paused'}</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={browserPerm === 'denied' || browserPerm === 'unsupported'}
                onClick={() => void handleRequestBrowserPermission()}
                className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-3.5 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-45 cursor-pointer"
              >
                <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {browserPerm === 'denied'
                    ? 'Browser Alerts Blocked'
                    : browserPerm === 'unsupported'
                    ? 'Browser Alerts Unsupported'
                    : 'Enable Browser Alerts'}
                </span>
              </button>
            )}
          </div>
        </div>

        <div className="border-t border-slate-800/80 pt-3 text-xs text-slate-300">
          <span className={`font-mono font-semibold ${isVerified ? 'text-emerald-300' : 'text-amber-300'}`}>
            {isVerified ? 'Verified Alert Monitoring Active' : 'Simulated Mode — Preview Checks Only (No Live Alerts Fired)'}
          </span>
          {' · '}
          <span>Active City: {selectedCity.city} (NAQI {currentAqi})</span>
          {' · '}
          <span className="text-slate-400">{provenance.observedAtDisplay}</span>
        </div>
      </div>

      {!isVerified && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-400/35 bg-amber-500/10 p-4 text-xs text-amber-100">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
          <span>
            Simulated Demo Data Active: BreatheWise never generates fake live alerts or browser push notifications from simulated data. Any matching threshold items shown below are explicitly labeled &ldquo;Simulated Preview Only&rdquo;.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left: Alert Rule Builder + Saved Rules */}
        <div className="space-y-4 lg:col-span-5">
          <form
            onSubmit={handleSaveRule}
            className="bw-glass-card rounded-2xl border border-slate-700/60 p-5 space-y-3.5"
          >
            <h2 className="font-display text-base font-bold text-white">
              {editingRuleId ? 'Edit Alert Preference' : 'Create Custom Alert Rule'}
            </h2>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="rule-city" className="mb-1 block text-xs font-medium text-slate-300">
                  Target City
                </label>
                <select
                  id="rule-city"
                  value={ruleCityId}
                  onChange={(e) => setRuleCityId(e.target.value)}
                  className="min-h-[38px] w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                >
                  <option value="all">All Selected Cities</option>
                  {DEMO_LOCATIONS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.city}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="rule-aqi" className="mb-1 block text-xs font-medium text-slate-300">
                  NAQI Threshold
                </label>
                <input
                  id="rule-aqi"
                  type="number"
                  min={25}
                  max={450}
                  value={aqiThreshold}
                  onChange={(e) => setAqiThreshold(Number(e.target.value) || 150)}
                  className="min-h-[38px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-xs tabular-nums text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="rule-pol" className="mb-1 block text-xs font-medium text-slate-300">
                  Pollutant of Interest
                </label>
                <select
                  id="rule-pol"
                  value={pollutantKey}
                  onChange={(e) => setPollutantKey(e.target.value as PollutantKey)}
                  className="min-h-[38px] w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                >
                  {(Object.keys(POLLUTANT_METADATA) as PollutantKey[]).map((k) => (
                    <option key={k} value={k}>
                      {POLLUTANT_METADATA[k].symbol} ({POLLUTANT_METADATA[k].unit})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="rule-pol-val" className="mb-1 block text-xs font-medium text-slate-300">
                  Pollutant Reference ({POLLUTANT_METADATA[pollutantKey].unit})
                </label>
                <input
                  id="rule-pol-val"
                  type="number"
                  min={0.5}
                  max={500}
                  step={0.5}
                  value={pollutantThreshold}
                  onChange={(e) => setPollutantThreshold(Number(e.target.value) || 60)}
                  className="min-h-[38px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-xs tabular-nums text-white"
                />
              </div>
            </div>

            <div>
              <label htmlFor="rule-freq" className="mb-1 block text-xs font-medium text-slate-300">
                Notification Frequency
              </label>
              <select
                id="rule-freq"
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as AlertFrequency)}
                className="min-h-[38px] w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
              >
                <option value="every_check">Immediate on New Event (Deduplicated)</option>
                <option value="hourly_digest">Hourly Digest</option>
                <option value="critical_only">High &amp; Critical Only</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2 border-t border-slate-800 pt-3 text-xs text-slate-300">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={catThreshold}
                  onChange={(e) => setCatThreshold(e.target.checked)}
                  className="accent-emerald-400"
                />
                <span>AQI Threshold</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={catChange}
                  onChange={(e) => setCatChange(e.target.checked)}
                  className="accent-emerald-400"
                />
                <span>Category Shift</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={catTrend}
                  onChange={(e) => setCatTrend(e.target.checked)}
                  className="accent-emerald-400"
                />
                <span>Rapid Trend</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={catPollutant}
                  onChange={(e) => setCatPollutant(e.target.checked)}
                  className="accent-emerald-400"
                />
                <span>Pollutant Spike</span>
              </label>
              <label className="flex items-center gap-2 col-span-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={catPrediction}
                  onChange={(e) => setCatPrediction(e.target.checked)}
                  className="accent-emerald-400"
                />
                <span>Verified Prediction Alerts (Observed Feeds Only)</span>
              </label>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 cursor-pointer"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>{editingRuleId ? 'Update Rule' : 'Save Alert Rule'}</span>
              </button>
              {editingRuleId && (
                <button
                  type="button"
                  onClick={resetRuleForm}
                  className="min-h-[40px] rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs text-slate-300 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          {/* Saved Rules List */}
          <div className="bw-glass-card rounded-2xl border border-slate-700/60 p-5 space-y-3">
            <h3 className="font-display text-sm font-bold text-white">
              Saved Alert Rules ({rules.length})
            </h3>
            {rules.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/75 p-3 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-white truncate">
                    {r.cityName} · NAQI ≥ {r.aqiThreshold}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {POLLUTANT_METADATA[r.pollutantKey].symbol} ≥ {r.pollutantThreshold}{' '}
                    {POLLUTANT_METADATA[r.pollutantKey].unit} ·{' '}
                    <span className={r.enabled ? 'text-emerald-300' : 'text-slate-500'}>
                      {r.enabled ? 'Enabled' : 'Paused'}
                    </span>
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setRules((prev) =>
                        prev.map((item) =>
                          item.id === r.id ? { ...item, enabled: !item.enabled } : item
                        )
                      )
                    }
                    className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-300 hover:text-white cursor-pointer"
                  >
                    {r.enabled ? 'Pause' : 'Enable'}
                  </button>
                  <button
                    type="button"
                    aria-label={`Edit rule for ${r.cityName}`}
                    onClick={() => handleStartEditRule(r)}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-300 hover:text-cyan-200 cursor-pointer"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete rule for ${r.cityName}`}
                    onClick={() => setRules((prev) => prev.filter((item) => item.id !== r.id))}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-400 hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Notification Centre */}
        <div className="bw-glass-card rounded-2xl border border-slate-700/60 p-5 space-y-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              {(['active', 'unread', 'history'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilterMode(tab)}
                  className={`min-h-[34px] rounded-lg px-3 py-1 text-xs font-semibold capitalize cursor-pointer ${
                    filterMode === tab
                      ? 'bg-cyan-500/20 border border-cyan-400/50 text-cyan-200'
                      : 'border border-slate-700 bg-slate-900 text-slate-300 hover:text-white'
                  }`}
                >
                  {tab === 'active'
                    ? `Active (${alerts.filter((a) => !a.dismissed).length})`
                    : tab === 'unread'
                    ? `Unread (${alerts.filter((a) => !a.dismissed && !a.read).length})`
                    : `History (${alerts.length})`}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() =>
                setAlerts((prev) => prev.map((a) => ({ ...a, read: true })))
              }
              className="inline-flex items-center gap-1 text-xs font-medium text-cyan-300 hover:text-cyan-200 cursor-pointer"
            >
              <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Mark All Read</span>
            </button>
          </div>

          {explainError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-400/35 bg-rose-500/10 p-3 text-xs text-rose-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" aria-hidden="true" />
              <span>{explainError}</span>
            </div>
          )}

          {visibleAlerts.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-700 bg-slate-950/60 p-8 text-center text-xs text-slate-400">
              No notifications match this filter yet. Events trigger automatically when active readings or verified predictions cross your saved rules without creating duplicate alerts.
            </div>
          ) : (
            <div className="space-y-3">
              {visibleAlerts.map((alert) => {
                const sevClass =
                  alert.severity === 'critical'
                    ? 'text-rose-300'
                    : alert.severity === 'high'
                    ? 'text-orange-300'
                    : alert.severity === 'warning'
                    ? 'text-amber-300'
                    : 'text-cyan-300';

                return (
                  <article
                    key={alert.id}
                    className={`rounded-xl border p-4 space-y-2.5 ${
                      alert.read
                        ? 'border-slate-800 bg-slate-950/60 opacity-85'
                        : 'border-cyan-400/35 bg-slate-900/90'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1">
                        <p className="text-[11px] font-mono text-slate-400">
                          <span className={`font-bold uppercase ${sevClass}`}>
                            {alert.severity}
                          </span>
                          {' · '}
                          <span
                            className={
                              alert.sourceBasis === 'predicted'
                                ? 'text-emerald-300'
                                : 'text-cyan-300'
                            }
                          >
                            {alert.sourceBasis === 'predicted'
                              ? 'Predicted Trend Alert'
                              : 'Observed Reading Alert'}
                          </span>
                          {alert.isSimulatedPreview && (
                            <>
                              {' · '}
                              <span className="text-amber-300 font-semibold">
                                Simulated Preview Only
                              </span>
                            </>
                          )}
                        </p>
                        <h3 className="font-display text-sm font-bold text-white">
                          {alert.title}
                        </h3>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {!alert.read && (
                          <button
                            type="button"
                            onClick={() =>
                              setAlerts((prev) =>
                                prev.map((a) =>
                                  a.id === alert.id ? { ...a, read: true } : a
                                )
                              )
                            }
                            className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] text-slate-300 hover:text-white cursor-pointer"
                          >
                            Mark Read
                          </button>
                        )}
                        {!alert.dismissed && (
                          <button
                            type="button"
                            aria-label={`Dismiss ${alert.title}`}
                            onClick={() =>
                              setAlerts((prev) =>
                                prev.map((a) =>
                                  a.id === alert.id
                                    ? { ...a, dismissed: true, read: true }
                                    : a
                                )
                              )
                            }
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-400 hover:text-white cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <p className="text-xs text-slate-300 leading-relaxed">{alert.message}</p>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2 text-[11px] text-slate-400">
                      <span>
                        Trigger: <strong className="font-mono text-slate-200">{alert.triggerMetricLabel}</strong> · {alert.dataSource} · {alert.timestampDisplay}
                      </span>

                      <button
                        type="button"
                        onClick={() => void handleExplainAlert(alert)}
                        disabled={explainingId === alert.id}
                        className="inline-flex items-center gap-1 font-semibold text-emerald-300 hover:text-emerald-200 disabled:opacity-50 cursor-pointer"
                      >
                        {explainingId === alert.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                        ) : (
                          <Sparkles className="h-3 w-3" aria-hidden="true" />
                        )}
                        <span>Explain with Gemini AI</span>
                      </button>
                    </div>

                    {alert.aiExplanation && (
                      <div className="rounded-lg border border-emerald-400/25 bg-emerald-950/20 p-3 text-xs text-slate-200 leading-relaxed">
                        <span className="font-semibold text-emerald-300">Gemini Explanation: </span>
                        {alert.aiExplanation}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
