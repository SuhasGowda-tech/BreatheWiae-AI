import { Fragment, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Compass,
  Database,
  HelpCircle,
  MapPin,
  Plus,
  RefreshCw,
  Scale,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import {
  DEMO_LOCATIONS,
  SIMULATION_SCENARIOS,
  getAqiCategory,
} from '../data/demoAirQualityData';
import {
  PRESET_SCENARIOS,
  SETTING_LABELS,
  buildTradeOffSummaryText,
  evaluateScenarioOptions,
} from '../data/simulatorScenarios';
import { DataProvenance, HourlyPoint, ScenarioId, UrbanLocationDemo } from '../types/airQuality';
import {
  ChoiceOption,
  ChoiceSetting,
  PreferencePriority,
  TradeOffScenario,
} from '../types/simulator';
import { DecisionGraph } from './DecisionGraph';

interface CompareChoicesSimulatorProps {
  selectedCity: UrbanLocationDemo;
  scenarioConditionId: ScenarioId;
  cityAqi: number;
  hourlyTrend: HourlyPoint[];
  liveSensorConnected: boolean;
  provenance: DataProvenance;
  onSelectCity: (city: UrbanLocationDemo) => void;
  onSelectCondition: (id: ScenarioId) => void;
  onOpenCustomModal: () => void;
  customScenarios: TradeOffScenario[];
  activeScenarioId: string;
  onSelectScenarioId: (id: string) => void;
  preference: PreferencePriority;
  onChangePreference: (pref: PreferencePriority) => void;
  aiDrawerOpen: boolean;
  onToggleAiDrawer: (open: boolean) => void;
}

const DEPARTURE_SLOTS = [
  '06:00',
  '07:00',
  '08:00',
  '09:00',
  '10:00',
  '12:00',
  '14:00',
  '16:00',
  '18:00',
  '20:00',
  '22:00',
];

function renderInlineBold(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

export function CompareChoicesSimulator({
  selectedCity,
  scenarioConditionId,
  cityAqi,
  hourlyTrend,
  liveSensorConnected,
  provenance,
  onSelectCity,
  onSelectCondition,
  onOpenCustomModal,
  customScenarios,
  activeScenarioId,
  onSelectScenarioId,
  preference,
  onChangePreference,
  aiDrawerOpen,
  onToggleAiDrawer,
}: CompareChoicesSimulatorProps) {
  const allScenarios = useMemo(
    () => [...PRESET_SCENARIOS, ...customScenarios],
    [customScenarios]
  );

  const baseScenario =
    allScenarios.find((s) => s.id === activeScenarioId) ?? allScenarios[0];

  const [editedOptionsByScenario, setEditedOptionsByScenario] = useState<
    Record<string, ChoiceOption[]>
  >({});

  const currentOptions =
    editedOptionsByScenario[baseScenario.id] ?? baseScenario.options;

  const [inspectedOptionId, setInspectedOptionId] = useState<string>(
    currentOptions[0]?.id ?? 'opt-a'
  );
  const [lockedDecisionId, setLockedDecisionId] = useState<string | null>(null);

  const [aiExplanation, setAiExplanation] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [followUpInput, setFollowUpInput] = useState('');
  const [followUpError, setFollowUpError] = useState<string | null>(null);

  const evaluatedOptions = useMemo(
    () => evaluateScenarioOptions(currentOptions, hourlyTrend, preference),
    [currentOptions, hourlyTrend, preference]
  );

  const inspectedOption =
    evaluatedOptions.find((o) => o.id === inspectedOptionId) ?? evaluatedOptions[0];

  const lockedDecision =
    evaluatedOptions.find((o) => o.id === lockedDecisionId) ??
    [...evaluatedOptions].sort((a, b) => b.overallFitScore - a.overallFitScore)[0];

  const cityCategory = getAqiCategory(cityAqi);

  const handleOptionEdit = <K extends keyof ChoiceOption>(
    optionId: string,
    field: K,
    value: ChoiceOption[K]
  ) => {
    setEditedOptionsByScenario((prev) => {
      const source = prev[baseScenario.id] ?? baseScenario.options;
      return {
        ...prev,
        [baseScenario.id]: source.map((opt) =>
          opt.id === optionId ? { ...opt, [field]: value } : opt
        ),
      };
    });
  };

  const handleResetEdits = () => {
    setEditedOptionsByScenario((prev) => {
      const next = { ...prev };
      delete next[baseScenario.id];
      return next;
    });
    setLockedDecisionId(null);
    setAiExplanation(null);
  };

  const isPresetCity = useMemo(
    () => DEMO_LOCATIONS.some((c) => c.id === selectedCity.id),
    [selectedCity.id]
  );

  const handleSwitchScenario = (sc: TradeOffScenario) => {
    onSelectScenarioId(sc.id);
    const firstOptId = (editedOptionsByScenario[sc.id] ?? sc.options)[0]?.id ?? 'opt-a';
    setInspectedOptionId(firstOptId);
    setLockedDecisionId(null);
    setAiExplanation(null);
    setAiError(null);
    const matchingCity = DEMO_LOCATIONS.find((c) => c.id === sc.defaultCityId);
    if (matchingCity && sc.category !== 'custom' && isPresetCity) {
      onSelectCity(matchingCity);
    }
  };

  const requestAiExplanation = async (customFollowUp?: string) => {
    if (customFollowUp !== undefined && customFollowUp.trim().length === 0) {
      setFollowUpError('Please enter a short question about these trade-offs.');
      return;
    }
    if (customFollowUp && customFollowUp.trim().length > 600) {
      setFollowUpError('Keep your question under 600 characters.');
      return;
    }

    setFollowUpError(null);
    setAiError(null);
    setAiLoading(true);
    onToggleAiDrawer(true);

    try {
      const response = await fetch('/api/explain-tradeoff', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          city: `${selectedCity.city}, ${selectedCity.district}`,
          scenarioTitle: baseScenario.title,
          preference,
          selectedOptionId: inspectedOption.id,
          options: evaluatedOptions,
          followUpQuestion: customFollowUp?.trim() || undefined,
        }),
      });

      const data = (await response.json()) as {
        explanation?: string;
        error?: string;
      };

      if (!response.ok || !data.explanation) {
        throw new Error(data.error || 'Could not generate AI trade-off explanation.');
      }

      setAiExplanation(data.explanation);
      if (customFollowUp) setFollowUpInput('');
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Unable to reach AI trade-off explainer.';
      setAiError(msg);
    } finally {
      setAiLoading(false);
    }
  };

  const exposureBadgeClass = (tier: string) => {
    if (tier === 'Lower Consideration') return 'text-emerald-300';
    if (tier === 'Moderate Consideration') return 'text-amber-300';
    return 'text-rose-300';
  };

  return (
    <div className="space-y-6">
      {/* Intro & Controls */}
      <section
        id="simulator"
        aria-label="Scenario Trade-Off Simulator Controls"
        className="space-y-5"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <p className="font-mono text-xs font-semibold text-cyan-300">
              BreatheWise · Smart Scenario Trade-Off Simulator
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Compare My Choices
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
              Real city life rarely offers a zero-pollution choice. Compare departure timing, setting, travel duration, and convenience side by side across 6 Indian scenarios—and see transparent trade-offs before you decide.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenCustomModal}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-4 py-2 text-xs font-bold text-cyan-200 transition-colors hover:bg-cyan-500/25 whitespace-nowrap cursor-pointer"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Create Custom Scenario</span>
            </button>
          </div>
        </div>

        {/* City Selector + Condition + Transparency Notice */}
        <div className="bw-surface-gradient rounded-2xl border border-slate-700/60 p-4 sm:p-5 space-y-4">
          <div className="flex flex-col gap-3 border-b border-slate-800 pb-3.5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
              <Database
                className={`h-3.5 w-3.5 shrink-0 ${
                  provenance.status === 'live_verified' || provenance.status === 'historical_verified'
                    ? 'text-emerald-300'
                    : 'text-amber-300'
                }`}
                aria-hidden="true"
              />
              <span
                className={`font-semibold ${
                  provenance.status === 'live_verified' || provenance.status === 'historical_verified'
                    ? 'text-emerald-300'
                    : 'text-amber-300'
                }`}
              >
                {provenance.status === 'live_verified'
                  ? `Live Verified Feed (${provenance.providerName})`
                  : provenance.status === 'historical_verified'
                  ? `Historical Verified Archive (${provenance.providerName})`
                  : provenance.status === 'fallback_demo'
                  ? 'Simulated Demo Fallback · Simplified Comparison Index'
                  : 'Simulated Demo Data · Simplified Comparison Index'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-slate-400">
                {liveSensorConnected &&
                (provenance.status === 'live_verified' ||
                  provenance.status === 'historical_verified')
                  ? `Observed ${provenance.observedAtDisplay} · Relative exposure scores remain illustrative comparisons`
                  : 'Relative exposure scores are simplified comparisons—not actual inhaled dose or medical risk'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <SlidersHorizontal className="h-3.5 w-3.5 text-emerald-400 mr-1" aria-hidden="true" />
              <div
                role="group"
                aria-label="Simulated day condition"
                className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-700/70 bg-slate-950 p-1"
              >
                {SIMULATION_SCENARIOS.map((cond) => (
                  <button
                    key={cond.id}
                    type="button"
                    onClick={() => onSelectCondition(cond.id)}
                    className={`min-h-[30px] rounded-lg px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      scenarioConditionId === cond.id
                        ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/35'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {cond.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-center">
            <div className="flex flex-wrap items-center gap-3 lg:col-span-6">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300 shrink-0">
                <MapPin className="h-4 w-4" aria-hidden="true" />
                <label htmlFor="sim-city-select">Location:</label>
              </div>
              <select
                id="sim-city-select"
                value={selectedCity.id}
                onChange={(e) => {
                  const found = DEMO_LOCATIONS.find((c) => c.id === e.target.value);
                  if (found) onSelectCity(found);
                }}
                className="min-h-[40px] flex-1 min-w-[200px] rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-medium text-white focus:border-cyan-400/60 focus:outline-none"
              >
                {!isPresetCity && (
                  <option value={selectedCity.id}>
                    Map Pin: {selectedCity.city} ({selectedCity.coordinatesLabel}) — Demo NAQI {selectedCity.baseAqi}
                  </option>
                )}
                {DEMO_LOCATIONS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.city} — {c.district} (Demo NAQI {c.baseAqi})
                  </option>
                ))}
              </select>
              <div className="flex flex-col">
                <span className={`font-mono text-xs font-semibold tabular-nums ${cityCategory.textClass}`}>
                  NAQI {cityAqi} · {cityCategory.shortLabel}
                </span>
                <span className="font-mono text-[11px] tabular-nums text-slate-400">
                  {selectedCity.coordinatesLabel}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 lg:col-span-6 lg:justify-end">
              <span className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
                <Scale className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
                <span>Priority:</span>
              </span>
              <div
                role="group"
                aria-label="User decision preference"
                className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-700/70 bg-slate-950 p-1"
              >
                {(
                  [
                    { id: 'time', label: 'Prioritize Time' },
                    { id: 'balanced', label: 'Balance Both' },
                    { id: 'exposure', label: 'Reduce Exposure' },
                  ] as { id: PreferencePriority; label: string }[]
                ).map((pref) => (
                  <button
                    key={pref.id}
                    type="button"
                    onClick={() => onChangePreference(pref.id)}
                    aria-pressed={preference === pref.id}
                    className={`min-h-[34px] rounded-lg px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      preference === pref.id
                        ? 'bg-emerald-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {pref.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* 6 Scenarios Strip: 5 Presets + Custom Scenario Launcher */}
        <div className="flex flex-wrap items-center gap-2">
          {allScenarios.map((sc) => {
            const active = sc.id === baseScenario.id;
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => handleSwitchScenario(sc)}
                className={`min-h-[40px] rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200'
                    : 'border-slate-700/70 bg-slate-950/80 text-slate-300 hover:border-slate-500 hover:text-white'
                }`}
              >
                {sc.category === 'custom' ? `Custom: ${sc.title}` : sc.categoryLabel}
              </button>
            );
          })}
          {customScenarios.length === 0 && (
            <button
              type="button"
              onClick={onOpenCustomModal}
              className="min-h-[40px] rounded-xl border border-dashed border-cyan-400/40 bg-slate-950/60 px-3.5 py-2 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/10 whitespace-nowrap cursor-pointer"
            >
              + Custom Scenario
            </button>
          )}
        </div>
      </section>

      {/* Active Scenario Banner + Editable 3-Option Comparison Grid */}
      <section
        aria-labelledby="active-scenario-heading"
        className="bw-surface-gradient bw-glow-accent rounded-2xl border border-cyan-400/20 p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-col gap-3 border-b border-slate-800 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-mono text-xs text-cyan-300">
              {baseScenario.categoryLabel} · {baseScenario.timeConstraintLabel}
            </p>
            <h2
              id="active-scenario-heading"
              className="mt-1 font-display text-xl font-bold text-white sm:text-2xl"
            >
              {baseScenario.title}
            </h2>
            <p className="mt-1 text-sm text-slate-300">{baseScenario.contextDescription}</p>
          </div>

          {editedOptionsByScenario[baseScenario.id] && (
            <button
              type="button"
              onClick={handleResetEdits}
              className="inline-flex min-h-[36px] items-center gap-1.5 self-start rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-200 hover:text-white whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset Option Edits</span>
            </button>
          )}
        </div>

        {/* 3 Editable Option Comparison Cards */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {evaluatedOptions.map((opt) => {
            const isInspected = opt.id === inspectedOption.id;
            const isLocked = opt.id === lockedDecisionId;
            const slotCat = getAqiCategory(opt.sampleSlotAqi);

            return (
              <article
                key={opt.id}
                className={`flex flex-col justify-between rounded-2xl border p-5 transition-colors ${
                  isLocked
                    ? 'border-emerald-400 bg-emerald-950/25'
                    : isInspected
                    ? 'border-cyan-400/60 bg-slate-900/95'
                    : 'border-slate-800 bg-slate-950/80'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-cyan-300">
                      {opt.slotLabel}
                    </span>
                    <span className="font-mono text-sm font-bold tabular-nums text-white">
                      Fit {opt.overallFitScore}/100
                    </span>
                  </div>

                  <h3 className="mt-1.5 font-display text-base font-bold text-white">
                    {opt.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">
                    {opt.summary}
                  </p>

                  {/* Live Editable Trade-Off Parameters */}
                  <div className="mt-4 space-y-3 border-t border-slate-800 pt-4 text-xs">
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label
                          htmlFor={`time-${opt.id}`}
                          className="mb-1 block text-[11px] text-slate-400"
                        >
                          Departure Time
                        </label>
                        <select
                          id={`time-${opt.id}`}
                          value={opt.departureTime}
                          onChange={(e) =>
                            handleOptionEdit(opt.id, 'departureTime', e.target.value)
                          }
                          className="min-h-[36px] w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-xs text-white"
                        >
                          {DEPARTURE_SLOTS.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor={`mins-${opt.id}`}
                          className="mb-1 block text-[11px] text-slate-400"
                        >
                          Est. Time (min)
                        </label>
                        <input
                          id={`mins-${opt.id}`}
                          type="number"
                          min={5}
                          max={240}
                          value={opt.estimatedMinutes}
                          onChange={(e) => {
                            const val = Math.min(240, Math.max(5, Number(e.target.value) || 5));
                            handleOptionEdit(opt.id, 'estimatedMinutes', val);
                          }}
                          className="min-h-[36px] w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 font-mono text-xs tabular-nums text-white"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor={`setting-${opt.id}`}
                        className="mb-1 block text-[11px] text-slate-400"
                      >
                        Setting / Mode
                      </label>
                      <select
                        id={`setting-${opt.id}`}
                        value={opt.setting}
                        onChange={(e) =>
                          handleOptionEdit(opt.id, 'setting', e.target.value as ChoiceSetting)
                        }
                        className="min-h-[36px] w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-white"
                      >
                        {(Object.keys(SETTING_LABELS) as ChoiceSetting[]).map((key) => (
                          <option key={key} value={key}>
                            {SETTING_LABELS[key]}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <div className="mb-1 flex items-center justify-between text-[11px]">
                        <label htmlFor={`conv-${opt.id}`} className="text-slate-400">
                          Convenience Rating
                        </label>
                        <span className="font-mono tabular-nums text-white">
                          {opt.convenienceScore}/5
                        </span>
                      </div>
                      <input
                        id={`conv-${opt.id}`}
                        type="range"
                        min={1}
                        max={5}
                        value={opt.convenienceScore}
                        onChange={(e) =>
                          handleOptionEdit(opt.id, 'convenienceScore', Number(e.target.value))
                        }
                        className="w-full accent-cyan-400 cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* Calculated Demo Readout */}
                  <div className="mt-4 space-y-1.5 border-t border-slate-800 pt-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Simulated Slot NAQI ({opt.departureTime})</span>
                      <span className={`font-mono font-semibold tabular-nums ${slotCat.textClass}`}>
                        {opt.sampleSlotAqi} · {slotCat.shortLabel}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Simplified Exposure Tier</span>
                      <span className={`font-semibold ${exposureBadgeClass(opt.relativeExposureTier)}`}>
                        {opt.relativeExposureTier}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Card Actions */}
                <div className="mt-4 flex items-center gap-2 border-t border-slate-800 pt-3">
                  <button
                    type="button"
                    onClick={() => setInspectedOptionId(opt.id)}
                    className={`min-h-[38px] flex-1 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      isInspected
                        ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200'
                        : 'border-slate-700 bg-slate-900 text-slate-300 hover:text-white'
                    }`}
                  >
                    Why This Option?
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLockedDecisionId(opt.id);
                      setInspectedOptionId(opt.id);
                    }}
                    className={`inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                      isLocked
                        ? 'bg-emerald-500 text-slate-950'
                        : 'border border-emerald-400/40 bg-slate-900 text-emerald-300 hover:bg-emerald-500/20'
                    }`}
                  >
                    {isLocked && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                    <span>{isLocked ? 'Chosen' : 'Choose'}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Visual Decision Graph + "Why This Option?" & Final Decision Card */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-6">
          <DecisionGraph
            options={evaluatedOptions}
            selectedOptionId={inspectedOption.id}
            preference={preference}
            onSelectOption={(id) => setInspectedOptionId(id)}
          />
        </div>

        <div className="space-y-6 lg:col-span-6">
          {/* Why This Option? */}
          <article
            aria-labelledby="why-option-heading"
            className="bw-glass-card rounded-2xl border border-slate-700/60 p-5 sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3.5">
              <div className="flex items-center gap-2">
                <HelpCircle className="h-4 w-4 text-cyan-300 shrink-0" aria-hidden="true" />
                <h2
                  id="why-option-heading"
                  className="font-display text-lg font-bold text-white"
                >
                  Why {inspectedOption.slotLabel}? — Trade-Off Breakdown
                </h2>
              </div>
              <span className="font-mono text-xs text-cyan-300">
                {inspectedOption.timeConstraint === 'on_time'
                  ? 'Fits Deadline'
                  : inspectedOption.timeConstraint === 'tight'
                  ? 'Tight Timing'
                  : 'Flexible Timing'}
              </span>
            </div>

            <p className="mt-3.5 text-sm leading-relaxed text-slate-200">
              {buildTradeOffSummaryText(
                inspectedOption,
                evaluatedOptions,
                preference,
                selectedCity.city
              )}
            </p>

            <div className="mt-4 grid grid-cols-1 gap-4 border-t border-slate-800 pt-4 sm:grid-cols-2">
              <div>
                <h3 className="text-xs font-semibold text-emerald-300">What You Gain</h3>
                <p className="mt-1 text-sm leading-relaxed text-slate-300">
                  {inspectedOption.whatYouGain}
                </p>
              </div>
              <div>
                <h3 className="text-xs font-semibold text-amber-300">What You Trade Off</h3>
                <p className="mt-1 text-sm leading-relaxed text-slate-300">
                  {inspectedOption.whatYouTradeOff}
                </p>
              </div>
            </div>

            <p className="mt-4 border-t border-slate-800 pt-3 text-xs text-slate-400">
              <strong className="text-white">Practical Step:</strong>{' '}
              {inspectedOption.practicalStep}
            </p>
          </article>

          {/* Final Decision Card */}
          <article
            id="decision"
            aria-labelledby="final-decision-heading"
            className="rounded-2xl border border-emerald-400/35 bg-gradient-to-br from-emerald-950/35 via-slate-900/90 to-slate-950 p-5 sm:p-6"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                  <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {lockedDecisionId
                      ? 'Your Selected Decision'
                      : 'Top Preference Match (Click "Choose" on any card to lock)'}
                  </span>
                </div>
                <h2
                  id="final-decision-heading"
                  className="mt-1.5 font-display text-xl font-bold text-white"
                >
                  {lockedDecision.slotLabel}: {lockedDecision.title}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => void requestAiExplanation()}
                disabled={aiLoading}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 transition-colors hover:bg-emerald-400 disabled:opacity-50 whitespace-nowrap cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{aiLoading ? 'Analyzing...' : 'Explain Trade-Offs with AI'}</span>
              </button>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-3 border-y border-slate-800 py-3 text-xs">
              <div>
                <span className="block text-slate-400">Departure</span>
                <span className="mt-0.5 block font-mono text-sm font-bold tabular-nums text-white">
                  {lockedDecision.departureTime}
                </span>
              </div>
              <div>
                <span className="block text-slate-400">Est. Duration</span>
                <span className="mt-0.5 block font-mono text-sm font-bold tabular-nums text-white">
                  {lockedDecision.estimatedMinutes} min
                </span>
              </div>
              <div>
                <span className="block text-slate-400">Slot NAQI</span>
                <span className="mt-0.5 block font-mono text-sm font-bold tabular-nums text-cyan-300">
                  {lockedDecision.sampleSlotAqi}
                </span>
              </div>
            </div>

            <div className="mt-3.5 space-y-1.5 text-sm text-slate-200">
              <p>
                <strong className="text-white">Why it fits:</strong> {lockedDecision.whatYouGain}
              </p>
              <p className="text-xs text-slate-400">
                <strong className="text-amber-300">Accepted trade-off:</strong>{' '}
                {lockedDecision.whatYouTradeOff}
              </p>
            </div>

            {aiDrawerOpen && (
              <div className="mt-5 rounded-xl border border-cyan-400/25 bg-slate-950/90 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-cyan-300">
                    <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Gemini AI Trade-Off Explainer</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => onToggleAiDrawer(false)}
                    className="text-xs text-slate-400 hover:text-white cursor-pointer"
                  >
                    Hide
                  </button>
                </div>

                {aiLoading && (
                  <p className="text-xs text-cyan-200">
                    Comparing your 3 options against {selectedCity.city}&apos;s simulated pattern...
                  </p>
                )}

                {aiError && (
                  <div
                    role="alert"
                    className="flex flex-col gap-2 rounded-lg border border-rose-400/30 bg-rose-500/10 p-3 text-xs text-rose-200 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-start gap-2">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
                      <span>{aiError}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void requestAiExplanation()}
                      className="self-start rounded-md border border-rose-300/30 bg-rose-500/20 px-2.5 py-1 font-semibold text-rose-100 hover:bg-rose-500/30 cursor-pointer"
                    >
                      Retry
                    </button>
                  </div>
                )}

                {aiExplanation && !aiLoading && (
                  <div className="space-y-2 text-sm leading-relaxed text-slate-200">
                    {aiExplanation.split(/\n{2,}/).map((para, idx) => (
                      <p key={idx}>{renderInlineBold(para)}</p>
                    ))}
                  </div>
                )}

                <form
                  noValidate
                  onSubmit={(e) => {
                    e.preventDefault();
                    void requestAiExplanation(followUpInput);
                  }}
                  className="pt-2 border-t border-slate-800 space-y-1.5"
                >
                  <div className="flex items-center gap-2">
                    <label htmlFor="ai-tradeoff-followup" className="sr-only">
                      Ask a follow-up question about these trade-offs
                    </label>
                    <input
                      id="ai-tradeoff-followup"
                      type="text"
                      value={followUpInput}
                      onChange={(e) => {
                        setFollowUpInput(e.target.value);
                        if (followUpError) setFollowUpError(null);
                      }}
                      placeholder="Ask a follow-up (e.g., What if it rains or I wear an N95?)..."
                      className="min-h-[38px] flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-cyan-400/60 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={aiLoading}
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 cursor-pointer"
                    >
                      <Send className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Ask</span>
                    </button>
                  </div>
                  {followUpError && (
                    <p role="alert" className="text-[11px] text-amber-300">
                      {followUpError}
                    </p>
                  )}
                </form>
              </div>
            )}
          </article>
        </div>
      </div>
    </div>
  );
}
