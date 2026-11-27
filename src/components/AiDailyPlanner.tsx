import { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronUp,
  Clock,
  Edit3,
  Loader2,
  MapPin,
  Plus,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trash2,
  Wand2,
  X,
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
  ACTIVITY_CATEGORIES,
  CONSTRAINT_LABELS,
  PRIORITY_LABELS,
  TRANSPORT_LABELS,
  derivePlannerConfidence,
  generateLocalDailyPlan,
  getAqiCategory,
  getDefaultActivitiesForCity,
  lookupHourlySlotExact,
} from '../data/demoAirQualityData';
import {
  ActivityCategory,
  ActivityPriority,
  DataProvenance,
  HourlyPoint,
  PlannerConfidenceLevel,
  PlannerConstraint,
  PlannerTransportMethod,
  RemixSuggestion,
  ScheduleActivity,
  UrbanLocationDemo,
} from '../types/airQuality';

interface AiDailyPlannerProps {
  selectedCity: UrbanLocationDemo;
  dominantPollutant: string;
  scenarioLabel: string;
  hourlyTrend: HourlyPoint[];
  provenance: DataProvenance;
  activities: ScheduleActivity[];
  onChangeActivities: (activities: ScheduleActivity[]) => void;
}

const PLANNER_TIME_SLOTS = Array.from({ length: 24 }, (_, h) =>
  `${String(h).padStart(2, '0')}:00`
);

const ENV_LABELS: Record<'outdoors' | 'mixed_transit' | 'indoors', string> = {
  outdoors: 'Outdoors',
  mixed_transit: 'Mixed Transit',
  indoors: 'Indoors',
};

const CONFIDENCE_TEXT_STYLES: Record<PlannerConfidenceLevel, { label: string; textClass: string }> = {
  high: { label: 'High Confidence', textClass: 'text-emerald-300' },
  moderate: { label: 'Moderate Confidence', textClass: 'text-cyan-300' },
  limited: { label: 'Limited Confidence', textClass: 'text-amber-300' },
};

const PRIORITY_TEXT_STYLES: Record<ActivityPriority, string> = {
  essential: 'text-rose-300',
  high: 'text-amber-300',
  medium: 'text-cyan-300',
  low: 'text-slate-400',
};

function slotToMinutes(timeSlot: string): number {
  const [hStr, mStr] = timeSlot.split(':');
  const h = Number(hStr ?? 0);
  const m = Number(mStr ?? 0);
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
}

function formatEndTime(startTime: string, durationMinutes: number): string {
  const total = slotToMinutes(startTime) + Math.max(10, durationMinutes);
  const endH = Math.floor(total / 60) % 24;
  const endM = total % 60;
  return `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;
}

function formatAqiDelta(delta: number | null): { text: string; toneClass: string } {
  if (delta === null || !Number.isFinite(delta)) {
    return { text: 'Data Unavailable', toneClass: 'text-amber-300' };
  }
  if (delta < 0) {
    return { text: `${delta} NAQI`, toneClass: 'text-emerald-300' };
  }
  if (delta > 0) {
    return { text: `+${delta} NAQI`, toneClass: 'text-amber-300' };
  }
  return { text: '0 NAQI (Same Hour)', toneClass: 'text-slate-300' };
}

function formatProvenanceBadge(status: DataProvenance['status']): {
  label: string;
  toneClass: string;
} {
  switch (status) {
    case 'live_verified':
      return { label: 'Live Verified Data', toneClass: 'text-emerald-300' };
    case 'historical_verified':
      return { label: 'Historical Verified Data', toneClass: 'text-cyan-300' };
    case 'fallback_demo':
      return { label: 'Simulated Demo Fallback', toneClass: 'text-amber-300' };
    default:
      return { label: 'Simulated Demo Data', toneClass: 'text-amber-300' };
  }
}

export function AiDailyPlanner({
  selectedCity,
  dominantPollutant,
  scenarioLabel,
  hourlyTrend,
  provenance,
  activities,
  onChangeActivities,
}: AiDailyPlannerProps) {
  // Add Activity Form State
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ActivityCategory>('commute');
  const [timeSlot, setTimeSlot] = useState('08:00');
  const [durationMinutes, setDurationMinutes] = useState(40);
  const [transportMethod, setTransportMethod] =
    useState<PlannerTransportMethod>('two_wheeler');
  const [environment, setEnvironment] = useState<'outdoors' | 'mixed_transit' | 'indoors'>('outdoors');
  const [timeConstraint, setTimeConstraint] = useState<PlannerConstraint>('fixed');
  const [priority, setPriority] = useState<ActivityPriority>('high');
  const [locationNote, setLocationNote] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  // User Daily Availability Window
  const [earliestHour, setEarliestHour] = useState(6);
  const [latestHour, setLatestHour] = useState(22);

  // Inline Edit Existing Activity State
  const [editingActivityId, setEditingActivityId] = useState<string | null>(null);
  const [actDraft, setActDraft] = useState<{
    title: string;
    timeSlot: string;
    durationMinutes: number;
    environment: 'outdoors' | 'mixed_transit' | 'indoors';
    transportMethod: PlannerTransportMethod;
    timeConstraint: PlannerConstraint;
    priority: ActivityPriority;
    locationNote: string;
  } | null>(null);

  // Plan Evaluation State
  const [planSummary, setPlanSummary] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<RemixSuggestion[]>([]);
  const [planSource, setPlanSource] = useState<'gemini' | 'local' | null>(null);
  const [evaluatedContextKey, setEvaluatedContextKey] = useState<string | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);
  const currentContextKey = `${selectedCity.id}|${scenarioLabel}|${provenance.status}|${provenance.observedAtIso}`;

  // Inline Modify Suggestion State
  const [editingSuggestionId, setEditingSuggestionId] = useState<string | null>(null);
  const [editTime, setEditTime] = useState('14:00');
  const [editEnv, setEditEnv] = useState<'outdoors' | 'mixed_transit' | 'indoors'>('outdoors');
  const [editTransport, setEditTransport] = useState<PlannerTransportMethod>('public_transit');
  const [confirmFixedOverride, setConfirmFixedOverride] = useState(false);
  const [expandedXaiId, setExpandedXaiId] = useState<string | null>(null);

  const validHours = useMemo(
    () =>
      hourlyTrend.filter(
        (h) => typeof h.aqi === 'number' && Number.isFinite(h.aqi) && h.aqi > 0
      ),
    [hourlyTrend]
  );

  const cleanestDaySlot = useMemo(() => {
    const windowSlots = validHours.filter(
      (h) => h.hour24 >= earliestHour && h.hour24 <= latestHour
    );
    return [...windowSlots].sort((a, b) => a.aqi - b.aqi)[0] ?? validHours[0] ?? null;
  }, [validHours, earliestHour, latestHour]);

  const sortedActivities = useMemo(
    () => [...activities].sort((a, b) => slotToMinutes(a.timeSlot) - slotToMinutes(b.timeSlot)),
    [activities]
  );

  // Detect any direct time overlap in user's current schedule
  const overlappingIds = useMemo(() => {
    const ids = new Set<string>();
    for (let i = 0; i < sortedActivities.length; i++) {
      for (let j = i + 1; j < sortedActivities.length; j++) {
        const a = sortedActivities[i];
        const b = sortedActivities[j];
        const aStart = slotToMinutes(a.timeSlot);
        const aEnd = aStart + Math.max(10, a.durationMinutes);
        const bStart = slotToMinutes(b.timeSlot);
        const bEnd = bStart + Math.max(10, b.durationMinutes);
        if (aStart < bEnd && bStart < aEnd) {
          ids.add(a.id);
          ids.add(b.id);
        }
      }
    }
    return ids;
  }, [sortedActivities]);

  // 24-hour chart dataset showing missing hours explicitly as null/0 with flag
  const timelineChartData = useMemo(() => {
    return PLANNER_TIME_SLOTS.map((slot, hour24) => {
      const exact = lookupHourlySlotExact(hourlyTrend, slot);
      const origActs = activities.filter((a) => a.timeSlot === slot);
      const optActs = suggestions.filter(
        (s) =>
          (s.status === 'accepted' || s.status === 'modified'
            ? s.suggestedTime
            : s.originalTime) === slot
      );
      return {
        hourLabel: slot,
        hour24,
        aqi: exact ? exact.aqi : 0,
        hasData: Boolean(exact),
        accentHex: exact ? getAqiCategory(exact.aqi).accentHex : '#334155',
        categoryLabel: exact ? getAqiCategory(exact.aqi).shortLabel : 'Unavailable',
        inWindow: hour24 >= earliestHour && hour24 <= latestHour,
        origCount: origActs.length,
        optCount: optActs.length,
      };
    });
  }, [hourlyTrend, activities, suggestions, earliestHour, latestHour]);

  // Comparison summaries (strictly computed over valid numeric AQI slots only)
  const scheduleComparison = useMemo(() => {
    if (suggestions.length === 0) return null;

    const activityById = new Map(activities.map((a) => [a.id, a]));
    const rows = sortedActivities
      .map((act) => {
        const sug = suggestions.find((s) => s.activityId === act.id);
        if (!sug) return null;
        const isApplied = sug.status === 'accepted' || sug.status === 'modified';
        const effectiveTime = isApplied ? sug.suggestedTime : sug.originalTime;
        const effectiveEnv = isApplied ? sug.suggestedEnvironment : sug.originalEnvironment;
        const effectiveTransport = isApplied ? sug.suggestedTransport : sug.originalTransport;
        const effectiveAqi = isApplied ? sug.suggestedAqi : sug.originalAqi;
        const effectiveTitle = isApplied ? sug.suggestedTitle : sug.originalTitle;
        return {
          activity: act,
          suggestion: sug,
          isApplied,
          effectiveTime,
          effectiveEnv,
          effectiveTransport,
          effectiveAqi,
          effectiveTitle,
        };
      })
      .filter((r): r is NonNullable<typeof r> => Boolean(r));

    const origNumeric = rows
      .map((r) => r.suggestion.originalAqi)
      .filter((v): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0);
    const optNumeric = rows
      .map((r) => r.effectiveAqi)
      .filter((v): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0);

    const origAvg =
      origNumeric.length > 0
        ? Math.round(origNumeric.reduce((sum, v) => sum + v, 0) / origNumeric.length)
        : null;
    const optAvg =
      optNumeric.length > 0
        ? Math.round(optNumeric.reduce((sum, v) => sum + v, 0) / optNumeric.length)
        : null;

    const fixedActivities = activities.filter((a) => a.timeConstraint === 'fixed');
    const fixedTimesIntact = fixedActivities.every((a) => {
      const sug = suggestions.find((s) => s.activityId === a.id);
      if (!sug) return true;
      const isApplied = sug.status === 'accepted' || sug.status === 'modified';
      return !isApplied || sug.suggestedTime === a.timeSlot;
    });

    const optimizedSorted = [...rows].sort(
      (a, b) => slotToMinutes(a.effectiveTime) - slotToMinutes(b.effectiveTime)
    );

    const appliedCount = rows.filter((r) => r.isApplied).length;
    const validActivityCoverage = activityById.size;

    return {
      rows,
      optimizedSorted,
      origAvg,
      optAvg,
      origAvgCount: origNumeric.length,
      optAvgCount: optNumeric.length,
      fixedTotal: fixedActivities.length,
      fixedTimesIntact,
      appliedCount,
      validActivityCoverage,
    };
  }, [suggestions, activities, sortedActivities]);

  const provBadge = formatProvenanceBadge(provenance.status);

  const handleAddActivity = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (cleanTitle.length < 2) {
      setFormError('Enter an activity description (for example, "College commute" or "Evening walk").');
      return;
    }
    if (!Number.isFinite(durationMinutes) || durationMinutes < 10 || durationMinutes > 240) {
      setFormError('Duration must be between 10 and 240 minutes.');
      return;
    }
    if (activities.length >= 12) {
      setFormError('You can include up to 12 activities in one daily plan.');
      return;
    }

    const nextAct: ScheduleActivity = {
      id: `act-${Date.now()}`,
      title: cleanTitle,
      category,
      timeSlot,
      environment,
      transportMethod: environment === 'indoors' ? 'none_indoor' : transportMethod,
      timeConstraint,
      priority,
      durationMinutes,
      locationNote: locationNote.trim() ? locationNote.trim().slice(0, 80) : undefined,
    };

    onChangeActivities([...activities, nextAct]);
    setTitle('');
    setLocationNote('');
    setFormError(null);
  };

  const handleRemoveActivity = (id: string) => {
    onChangeActivities(activities.filter((a) => a.id !== id));
    setSuggestions((prev) => prev.filter((s) => s.activityId !== id));
    if (editingActivityId === id) {
      setEditingActivityId(null);
      setActDraft(null);
    }
  };

  const startEditActivity = (act: ScheduleActivity) => {
    setEditingActivityId(act.id);
    setActDraft({
      title: act.title,
      timeSlot: act.timeSlot,
      durationMinutes: act.durationMinutes,
      environment: act.environment,
      transportMethod: act.transportMethod,
      timeConstraint: act.timeConstraint,
      priority: act.priority,
      locationNote: act.locationNote || '',
    });
  };

  const saveEditActivity = (id: string) => {
    if (!actDraft) return;
    const cleanTitle = actDraft.title.trim();
    if (cleanTitle.length < 2) return;
    const safeDur = Math.max(10, Math.min(240, Number(actDraft.durationMinutes) || 30));

    onChangeActivities(
      activities.map((a) =>
        a.id === id
          ? {
              ...a,
              title: cleanTitle,
              timeSlot: actDraft.timeSlot,
              durationMinutes: safeDur,
              environment: actDraft.environment,
              transportMethod:
                actDraft.environment === 'indoors' ? 'none_indoor' : actDraft.transportMethod,
              timeConstraint: actDraft.timeConstraint,
              priority: actDraft.priority,
              locationNote: actDraft.locationNote.trim()
                ? actDraft.locationNote.trim().slice(0, 80)
                : undefined,
            }
          : a
      )
    );
    setEditingActivityId(null);
    setActDraft(null);
    // Clear stale suggestions for edited schedule so user knows to re-evaluate
    if (suggestions.length > 0) {
      setEvaluatedContextKey('stale');
    }
  };

  const handleRestoreDefaults = () => {
    onChangeActivities(getDefaultActivitiesForCity());
    setSuggestions([]);
    setPlanSummary(null);
    setPlanSource(null);
    setPlanError(null);
    setEditingActivityId(null);
    setEditingSuggestionId(null);
  };

  const handleRunLocalPlan = () => {
    if (activities.length === 0) {
      setPlanError('Add at least one activity before analyzing your day.');
      return;
    }
    setPlanError(null);
    const localSuggestions = generateLocalDailyPlan(
      activities,
      hourlyTrend,
      dominantPollutant,
      {
        earliestHour,
        latestHour,
        provenance,
        cityName: selectedCity.city,
      }
    );
    setSuggestions(localSuggestions);
    setPlanSource('local');
    setEvaluatedContextKey(currentContextKey);

    const sourceDescriptor =
      provenance.status === 'live_verified'
        ? 'live verified CAMS hourly data'
        : provenance.status === 'historical_verified'
        ? 'historical verified CAMS hourly data'
        : 'simulated 24-hour diurnal curve';
    setPlanSummary(
      `Evaluated ${activities.length} activities against ${selectedCity.city}'s ${sourceDescriptor} (${validHours.length}/24 slots available) within your ${String(earliestHour).padStart(2, '0')}:00–${String(latestHour).padStart(2, '0')}:00 window while preserving fixed commitments.`
    );
  };

  const handleRunGeminiPlan = async () => {
    if (activities.length === 0) {
      setPlanError('Add at least one activity before running AI Daily Planning.');
      return;
    }
    setPlanError(null);
    setLoadingAi(true);

    try {
      const response = await fetch('/api/plan-day', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          city: `${selectedCity.city}, ${selectedCity.district}`,
          scenarioLabel,
          dominantPollutant,
          hourlyTrend,
          activities,
          availabilityWindow: {
            earliestHour,
            latestHour,
          },
          provenance: {
            status: provenance.status,
            providerName: provenance.providerName,
            observedAtDisplay: provenance.observedAtDisplay,
            limitations: provenance.limitations,
          },
        }),
      });

      const data = (await response.json()) as {
        summary?: string;
        suggestions?: Array<{
          activityId: string;
          actionType: RemixSuggestion['actionType'];
          suggestedTitle: string;
          suggestedTime: string;
          suggestedEnvironment: RemixSuggestion['suggestedEnvironment'];
          suggestedTransport: PlannerTransportMethod;
          reason: string;
          timeTradeOff: string;
          exposureComparison: string;
          confidenceLevel?: PlannerConfidenceLevel;
          confidenceReason?: string;
          practicalAlternatives: string[];
          practicalTip: string;
        }>;
        error?: string;
      };

      if (!response.ok || !Array.isArray(data.suggestions)) {
        throw new Error(data.error || 'Unable to generate AI daily plan.');
      }

      const hydrated: RemixSuggestion[] = activities.map((act) => {
        const aiItem = data.suggestions?.find((s) => s.activityId === act.id);
        const origSlot = lookupHourlySlotExact(hourlyTrend, act.timeSlot);
        const origAqi = origSlot ? origSlot.aqi : null;

        if (!aiItem) {
          return generateLocalDailyPlan([act], hourlyTrend, dominantPollutant, {
            earliestHour,
            latestHour,
            provenance,
            cityName: selectedCity.city,
          })[0];
        }

        // Strict missing-data & fixed-commitment guards on client too
        if (origAqi === null) {
          const conf = derivePlannerConfidence(provenance, hourlyTrend, false);
          return {
            activityId: act.id,
            originalTitle: act.title,
            originalTime: act.timeSlot,
            originalEnvironment: act.environment,
            originalTransport: act.transportMethod,
            originalAqi: null,
            priority: act.priority,
            isFixedConstraint: act.timeConstraint === 'fixed',
            actionType: 'keep_as_is',
            suggestedTitle: act.title,
            suggestedTime: act.timeSlot,
            suggestedEnvironment: act.environment,
            suggestedTransport: act.transportMethod,
            suggestedAqi: null,
            aqiDelta: null,
            reason: `Hourly AQI data for ${act.timeSlot} in ${selectedCity.city} is unavailable in the active dataset. No missing AQI values were fabricated.`,
            timeTradeOff: 'No time change applied while slot telemetry is unavailable.',
            exposureComparison:
              'Slot-to-slot relative comparison unavailable without an observation for this hour.',
            confidenceLevel: 'limited',
            confidenceReason: conf.reason,
            dataQualityNote: conf.dataQualityNote,
            practicalAlternatives: Array.isArray(aiItem.practicalAlternatives)
              ? aiItem.practicalAlternatives
              : [],
            practicalTip: aiItem.practicalTip || 'Check nearby hours with available readings.',
            status: 'pending',
          };
        }

        const safeTime =
          act.timeConstraint === 'fixed' ? act.timeSlot : aiItem.suggestedTime || act.timeSlot;
        const sugSlot = lookupHourlySlotExact(hourlyTrend, safeTime);
        const sugAqi = sugSlot ? sugSlot.aqi : null;
        const conf = derivePlannerConfidence(provenance, hourlyTrend, true);
        const aqiDelta =
          origAqi !== null && sugAqi !== null ? sugAqi - origAqi : null;

        const validConfidence: PlannerConfidenceLevel =
          aiItem.confidenceLevel === 'high' ||
          aiItem.confidenceLevel === 'moderate' ||
          aiItem.confidenceLevel === 'limited'
            ? aiItem.confidenceLevel
            : conf.level;

        return {
          activityId: act.id,
          originalTitle: act.title,
          originalTime: act.timeSlot,
          originalEnvironment: act.environment,
          originalTransport: act.transportMethod,
          originalAqi: origAqi,
          priority: act.priority,
          isFixedConstraint: act.timeConstraint === 'fixed',
          actionType: aiItem.actionType || 'keep_as_is',
          suggestedTitle: aiItem.suggestedTitle || act.title,
          suggestedTime: safeTime,
          suggestedEnvironment: aiItem.suggestedEnvironment || act.environment,
          suggestedTransport: aiItem.suggestedTransport || act.transportMethod,
          suggestedAqi: sugAqi,
          aqiDelta,
          reason: aiItem.reason,
          timeTradeOff: aiItem.timeTradeOff,
          exposureComparison: aiItem.exposureComparison,
          confidenceLevel: sugAqi === null ? 'limited' : validConfidence,
          confidenceReason: aiItem.confidenceReason || conf.reason,
          dataQualityNote: conf.dataQualityNote,
          practicalAlternatives: Array.isArray(aiItem.practicalAlternatives)
            ? aiItem.practicalAlternatives
            : [],
          practicalTip: aiItem.practicalTip,
          status: 'pending',
        };
      });

      setSuggestions(hydrated);
      setPlanSummary(
        data.summary ||
          `AI analyzed ${activities.length} activities against ${selectedCity.city}'s active hourly pattern (${validHours.length}/24 slots).`
      );
      setPlanSource('gemini');
      setEvaluatedContextKey(currentContextKey);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to reach AI Daily Planner.';
      setPlanError(msg);
    } finally {
      setLoadingAi(false);
    }
  };

  const updateSuggestionStatus = (
    activityId: string,
    status: RemixSuggestion['status']
  ) => {
    setSuggestions((prev) =>
      prev.map((s) => (s.activityId === activityId ? { ...s, status } : s))
    );
  };

  const handleAcceptAllFlexible = () => {
    setSuggestions((prev) =>
      prev.map((s) => {
        if (s.isFixedConstraint && s.suggestedTime !== s.originalTime) {
          return s;
        }
        if (s.originalAqi === null) return s;
        return { ...s, status: 'accepted' };
      })
    );
  };

  const handleRestoreOriginalSchedule = () => {
    setSuggestions((prev) =>
      prev.map((s) => ({
        ...s,
        status: 'pending',
      }))
    );
    setEditingSuggestionId(null);
  };

  const startModifying = (s: RemixSuggestion) => {
    setEditingSuggestionId(s.activityId);
    setEditTime(s.suggestedTime);
    setEditEnv(s.suggestedEnvironment);
    setEditTransport(s.suggestedTransport);
    setConfirmFixedOverride(false);
  };

  const saveModification = (s: RemixSuggestion) => {
    if (s.isFixedConstraint && editTime !== s.originalTime && !confirmFixedOverride) {
      return;
    }
    const updatedSlot = lookupHourlySlotExact(hourlyTrend, editTime);
    const updatedAqi = updatedSlot ? updatedSlot.aqi : null;
    const updatedDelta =
      s.originalAqi !== null && updatedAqi !== null ? updatedAqi - s.originalAqi : null;

    setSuggestions((prev) =>
      prev.map((item) =>
        item.activityId === s.activityId
          ? {
              ...item,
              suggestedTime: editTime,
              suggestedEnvironment: editEnv,
              suggestedTransport: editEnv === 'indoors' ? 'none_indoor' : editTransport,
              suggestedAqi: updatedAqi,
              aqiDelta: updatedDelta,
              status: 'modified',
            }
          : item
      )
    );
    setEditingSuggestionId(null);
    setConfirmFixedOverride(false);
  };

  const acceptedCount = suggestions.filter(
    (s) => s.status === 'accepted' || s.status === 'modified'
  ).length;

  return (
    <section
      id="ai-planner"
      aria-labelledby="ai-planner-heading"
      className="space-y-6"
    >
      {/* Header & Provenance */}
      <div className="bw-surface-gradient rounded-2xl border border-emerald-400/20 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono font-semibold text-emerald-300">
              <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>AI Daily Planner · Explainable Schedule Optimization</span>
            </div>
            <h1
              id="ai-planner-heading"
              className="mt-1 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl"
            >
              Plan Your Day Around {selectedCity.city}&apos;s Air Pattern
            </h1>
            <p className="mt-1.5 max-w-3xl text-sm text-slate-300">
              Build a realistic daily timeline with priorities, durations, transport modes, and fixed or flexible commitments. BreatheWise evaluates {selectedCity.city}&apos;s hourly data (
              {cleanestDaySlot ? (
                <>
                  lowest NAQI window in range ~<span className="font-mono font-semibold text-emerald-300">{cleanestDaySlot.hourLabel}</span> (NAQI {cleanestDaySlot.aqi})
                </>
              ) : (
                'no valid hourly NAQI data in selected range'
              )}
              ) without shifting fixed commitments automatically.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleRunLocalPlan}
              disabled={loadingAi}
              className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-600 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-100 hover:border-cyan-400/50 cursor-pointer"
            >
              <Wand2 className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
              <span>Quick Pattern Plan</span>
            </button>
            <button
              type="button"
              onClick={() => void handleRunGeminiPlan()}
              disabled={loadingAi}
              className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
            >
              {loadingAi ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{loadingAi ? 'Analyzing Schedule...' : 'Optimize Day with Gemini AI'}</span>
            </button>
          </div>
        </div>

        {/* Data Quality & Availability Window Bar */}
        <div className="grid grid-cols-1 gap-3 border-t border-slate-800/80 pt-3.5 lg:grid-cols-12 lg:items-center text-xs">
          <div className="lg:col-span-7 text-slate-300">
            <span className={`font-mono font-semibold ${provBadge.toneClass}`}>
              {provBadge.label}
            </span>
            {' · '}
            <span>{provenance.providerName}</span>
            {' · '}
            <span className="font-mono tabular-nums text-slate-200">
              {validHours.length}/24 hourly slots
            </span>
            {' · '}
            <span className="text-slate-400">Observed {provenance.observedAtDisplay}</span>
            {validHours.length < 24 && (
              <p className="mt-1 text-[11px] text-amber-300">
                Partial hourly coverage: missing hours display as Unavailable and are never fabricated.
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 lg:col-span-5 lg:justify-end">
            <label htmlFor="avail-start" className="text-[11px] text-slate-400">
              Your Day Window:
            </label>
            <select
              id="avail-start"
              value={earliestHour}
              onChange={(e) => {
                const next = Number(e.target.value);
                setEarliestHour(next);
                if (next >= latestHour) setLatestHour(Math.min(23, next + 1));
              }}
              className="min-h-[34px] rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-xs tabular-nums text-white"
            >
              {Array.from({ length: 22 }, (_, h) => (
                <option key={h} value={h}>
                  {String(h).padStart(2, '0')}:00
                </option>
              ))}
            </select>
            <span className="text-slate-500">to</span>
            <select
              id="avail-end"
              value={latestHour}
              onChange={(e) => {
                const next = Number(e.target.value);
                setLatestHour(Math.max(earliestHour + 1, next));
              }}
              className="min-h-[34px] rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-xs tabular-nums text-white"
            >
              {Array.from({ length: 24 }, (_, h) => h)
                .filter((h) => h > earliestHour)
                .map((h) => (
                  <option key={h} value={h}>
                    {String(h).padStart(2, '0')}:00
                  </option>
                ))}
            </select>
          </div>
        </div>
      </div>

      {/* Add Activity Builder + Current Timeline */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left: Add Activity Form */}
        <form
          onSubmit={handleAddActivity}
          noValidate
          className="bw-glass-card rounded-2xl border border-slate-700/60 p-5 space-y-3.5 lg:col-span-5"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-white">
              Add an Activity to Your Day
            </h2>
            <button
              type="button"
              onClick={handleRestoreDefaults}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400 hover:text-cyan-300 cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>Reset Sample Day</span>
            </button>
          </div>

          <div>
            <label htmlFor="act-title" className="mb-1 block text-xs font-medium text-slate-300">
              Activity Name
            </label>
            <input
              id="act-title"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (formError) setFormError(null);
              }}
              placeholder="e.g., College morning commute, 5 km run, market errand..."
              className="min-h-[40px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-cyan-400/60 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="act-cat" className="mb-1 block text-xs font-medium text-slate-300">
                Activity Type
              </label>
              <select
                id="act-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as ActivityCategory)}
                className="min-h-[38px] w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
              >
                {ACTIVITY_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="act-time" className="mb-1 block text-xs font-medium text-slate-300">
                Start Time
              </label>
              <select
                id="act-time"
                value={timeSlot}
                onChange={(e) => setTimeSlot(e.target.value)}
                className="min-h-[38px] w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs tabular-nums text-white"
              >
                {PLANNER_TIME_SLOTS.map((t) => {
                  const pt = lookupHourlySlotExact(hourlyTrend, t);
                  return (
                    <option key={t} value={t}>
                      {t} ({pt ? `NAQI ${pt.aqi}` : 'Unavailable'})
                    </option>
                  );
                })}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="act-env" className="mb-1 block text-xs font-medium text-slate-300">
                Setting
              </label>
              <select
                id="act-env"
                value={environment}
                onChange={(e) =>
                  setEnvironment(e.target.value as 'outdoors' | 'mixed_transit' | 'indoors')
                }
                className="min-h-[38px] w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
              >
                <option value="outdoors">Outdoors</option>
                <option value="mixed_transit">Mixed (Walk + Transit)</option>
                <option value="indoors">Indoors</option>
              </select>
            </div>

            <div>
              <label htmlFor="act-dur" className="mb-1 block text-xs font-medium text-slate-300">
                Duration (minutes)
              </label>
              <input
                id="act-dur"
                type="number"
                min={10}
                max={240}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value) || 30)}
                className="min-h-[38px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-xs tabular-nums text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="act-trans" className="mb-1 block text-xs font-medium text-slate-300">
                Transport Mode
              </label>
              <select
                id="act-trans"
                value={environment === 'indoors' ? 'none_indoor' : transportMethod}
                disabled={environment === 'indoors'}
                onChange={(e) =>
                  setTransportMethod(e.target.value as PlannerTransportMethod)
                }
                className="min-h-[38px] w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white disabled:opacity-50"
              >
                {(Object.keys(TRANSPORT_LABELS) as PlannerTransportMethod[]).map((k) => (
                  <option key={k} value={k}>
                    {TRANSPORT_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="act-priority" className="mb-1 block text-xs font-medium text-slate-300">
                Priority
              </label>
              <select
                id="act-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as ActivityPriority)}
                className="min-h-[38px] w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
              >
                {(Object.keys(PRIORITY_LABELS) as ActivityPriority[]).map((p) => (
                  <option key={p} value={p}>
                    {PRIORITY_LABELS[p]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="act-constraint" className="mb-1 block text-xs font-medium text-slate-300">
                Timing Flexibility
              </label>
              <select
                id="act-constraint"
                value={timeConstraint}
                onChange={(e) => setTimeConstraint(e.target.value as PlannerConstraint)}
                className="min-h-[38px] w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
              >
                {(Object.keys(CONSTRAINT_LABELS) as PlannerConstraint[]).map((k) => (
                  <option key={k} value={k}>
                    {CONSTRAINT_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="act-corridor" className="mb-1 block text-xs font-medium text-slate-300">
                Corridor / Place Note (optional)
              </label>
              <input
                id="act-corridor"
                type="text"
                maxLength={80}
                value={locationNote}
                onChange={(e) => setLocationNote(e.target.value)}
                placeholder="e.g., Silk Board, Park track"
                className="min-h-[38px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-cyan-400/60 focus:outline-none"
              />
            </div>
          </div>

          {formError && (
            <p role="alert" className="text-xs text-amber-300">
              {formError}
            </p>
          )}

          <button
            type="submit"
            className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-4 py-2 text-xs font-bold text-cyan-200 hover:bg-cyan-500/25 cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add Activity to Timeline</span>
          </button>
        </form>

        {/* Right: Current Activity Timeline */}
        <div className="bw-glass-card rounded-2xl border border-slate-700/60 p-5 space-y-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-white">
                Your Daily Schedule ({sortedActivities.length})
              </h2>
              <p className="text-xs text-slate-400">
                Chronological view · {selectedCity.city} ({scenarioLabel})
              </p>
            </div>
            {overlappingIds.size > 0 && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-300">
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Time overlap detected</span>
              </span>
            )}
          </div>

          {sortedActivities.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-700 bg-slate-950/60 p-8 text-center text-xs text-slate-400">
              Your timeline is empty. Add activities on the left—such as college commute, walking, outdoor exercise, or shopping—to generate a pollution-aware schedule.
            </div>
          ) : (
            <div className="space-y-2.5">
              {sortedActivities.map((act) => {
                const slot = lookupHourlySlotExact(hourlyTrend, act.timeSlot);
                const slotCat = slot ? getAqiCategory(slot.aqi) : null;
                const isEditingAct = editingActivityId === act.id && actDraft !== null;
                const hasOverlap = overlappingIds.has(act.id);

                return (
                  <div
                    key={act.id}
                    className={`rounded-xl border p-3.5 space-y-3 ${
                      hasOverlap
                        ? 'border-amber-400/45 bg-amber-950/15'
                        : 'border-slate-800 bg-slate-950/75'
                    }`}
                  >
                    {!isEditingAct ? (
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-bold tabular-nums text-cyan-300">
                              {act.timeSlot}–{formatEndTime(act.timeSlot, act.durationMinutes)}
                            </span>
                            <span className="font-display text-sm font-semibold text-white truncate">
                              {act.title}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400">
                            <span className={`font-semibold ${PRIORITY_TEXT_STYLES[act.priority]}`}>
                              {PRIORITY_LABELS[act.priority]}
                            </span>
                            {' · '}
                            {act.durationMinutes} min · {ENV_LABELS[act.environment]} ·{' '}
                            {TRANSPORT_LABELS[act.transportMethod]} ·{' '}
                            <span className="text-slate-300">
                              {CONSTRAINT_LABELS[act.timeConstraint]}
                            </span>
                          </p>
                          {(act.locationNote || hasOverlap) && (
                            <p className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                              {act.locationNote && (
                                <span className="inline-flex items-center gap-1 text-slate-300">
                                  <MapPin className="h-3 w-3 text-cyan-400" aria-hidden="true" />
                                  <span>{act.locationNote}</span>
                                </span>
                              )}
                              {hasOverlap && (
                                <span className="text-amber-300">
                                  Overlaps another scheduled block
                                </span>
                              )}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0">
                          <div className="text-right">
                            {slot && slotCat ? (
                              <>
                                <span
                                  className={`font-mono text-xs font-bold tabular-nums ${slotCat.textClass}`}
                                >
                                  NAQI {slot.aqi}
                                </span>
                                <span className="block text-[10px] text-slate-400">
                                  {slotCat.shortLabel}
                                </span>
                              </>
                            ) : (
                              <>
                                <span className="font-mono text-xs font-semibold text-amber-300">
                                  Unavailable
                                </span>
                                <span className="block text-[10px] text-slate-500">
                                  Missing hour
                                </span>
                              </>
                            )}
                          </div>
                          <button
                            type="button"
                            aria-label={`Edit ${act.title}`}
                            onClick={() => startEditActivity(act)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-300 hover:border-cyan-400/40 hover:text-cyan-200 cursor-pointer"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Remove ${act.title}`}
                            onClick={() => handleRemoveActivity(act.id)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-400 hover:border-rose-400/40 hover:text-rose-300 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <p className="text-xs font-semibold text-cyan-200">
                          Edit Scheduled Activity
                        </p>
                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 text-xs">
                          <input
                            type="text"
                            value={actDraft.title}
                            onChange={(e) =>
                              setActDraft({ ...actDraft, title: e.target.value })
                            }
                            aria-label="Edit activity name"
                            className="min-h-[36px] rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-white sm:col-span-2"
                          />
                          <select
                            value={actDraft.timeSlot}
                            onChange={(e) =>
                              setActDraft({ ...actDraft, timeSlot: e.target.value })
                            }
                            aria-label="Edit start time"
                            className="min-h-[36px] rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-white"
                          >
                            {PLANNER_TIME_SLOTS.map((t) => {
                              const pt = lookupHourlySlotExact(hourlyTrend, t);
                              return (
                                <option key={t} value={t}>
                                  {t} ({pt ? `NAQI ${pt.aqi}` : 'Unavailable'})
                                </option>
                              );
                            })}
                          </select>
                          <input
                            type="number"
                            min={10}
                            max={240}
                            value={actDraft.durationMinutes}
                            onChange={(e) =>
                              setActDraft({
                                ...actDraft,
                                durationMinutes: Number(e.target.value) || 30,
                              })
                            }
                            aria-label="Edit duration minutes"
                            className="min-h-[36px] rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 font-mono text-white"
                          />
                          <select
                            value={actDraft.environment}
                            onChange={(e) =>
                              setActDraft({
                                ...actDraft,
                                environment: e.target.value as
                                  | 'outdoors'
                                  | 'mixed_transit'
                                  | 'indoors',
                              })
                            }
                            aria-label="Edit setting"
                            className="min-h-[36px] rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-white"
                          >
                            <option value="outdoors">Outdoors</option>
                            <option value="mixed_transit">Mixed Transit</option>
                            <option value="indoors">Indoors</option>
                          </select>
                          <select
                            value={
                              actDraft.environment === 'indoors'
                                ? 'none_indoor'
                                : actDraft.transportMethod
                            }
                            disabled={actDraft.environment === 'indoors'}
                            onChange={(e) =>
                              setActDraft({
                                ...actDraft,
                                transportMethod: e.target.value as PlannerTransportMethod,
                              })
                            }
                            aria-label="Edit transport method"
                            className="min-h-[36px] rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-white disabled:opacity-50"
                          >
                            {(Object.keys(TRANSPORT_LABELS) as PlannerTransportMethod[]).map(
                              (k) => (
                                <option key={k} value={k}>
                                  {TRANSPORT_LABELS[k]}
                                </option>
                              )
                            )}
                          </select>
                          <select
                            value={actDraft.priority}
                            onChange={(e) =>
                              setActDraft({
                                ...actDraft,
                                priority: e.target.value as ActivityPriority,
                              })
                            }
                            aria-label="Edit priority"
                            className="min-h-[36px] rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-white"
                          >
                            {(Object.keys(PRIORITY_LABELS) as ActivityPriority[]).map((p) => (
                              <option key={p} value={p}>
                                {PRIORITY_LABELS[p]}
                              </option>
                            ))}
                          </select>
                          <select
                            value={actDraft.timeConstraint}
                            onChange={(e) =>
                              setActDraft({
                                ...actDraft,
                                timeConstraint: e.target.value as PlannerConstraint,
                              })
                            }
                            aria-label="Edit timing flexibility"
                            className="min-h-[36px] rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-white"
                          >
                            {(Object.keys(CONSTRAINT_LABELS) as PlannerConstraint[]).map((k) => (
                              <option key={k} value={k}>
                                {CONSTRAINT_LABELS[k]}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => saveEditActivity(act.id)}
                            className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 cursor-pointer"
                          >
                            Save Activity
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingActivityId(null);
                              setActDraft(null);
                            }}
                            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-300 hover:text-white cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {planError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-400/35 bg-rose-500/10 p-3 text-xs text-rose-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" aria-hidden="true" />
              <span>{planError}</span>
            </div>
          )}
        </div>
      </div>

      {/* 24-Hour City AQI & Scheduled Window Strip */}
      <div className="bw-glass-card rounded-2xl border border-slate-700/60 p-5 space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-base font-bold text-white">
              24-Hour {selectedCity.city} Hourly NAQI Pattern &amp; Activity Placement
            </h2>
            <p className="text-xs text-slate-400">
              Your availability window ({String(earliestHour).padStart(2, '0')}:00–
              {String(latestHour).padStart(2, '0')}:00) highlighted; missing hours appear as empty gaps and are never interpolated.
            </p>
          </div>
          <div className="text-xs font-mono text-slate-300">
            Valid Hours: <span className="tabular-nums text-white">{validHours.length}/24</span>
          </div>
        </div>

        <div className="h-44 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={timelineChartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
              <XAxis
                dataKey="hourLabel"
                stroke="#64748b"
                tick={{ fill: '#94a3b8', fontSize: 10 }}
                interval={2}
              />
              <YAxis
                stroke="#64748b"
                tick={{ fill: '#94a3b8', fontSize: 10 }}
              />
              <Tooltip
                cursor={{ fill: 'rgba(148, 163, 184, 0.08)' }}
                contentStyle={{
                  backgroundColor: '#0f172a',
                  border: '1px solid #334155',
                  borderRadius: '10px',
                  fontSize: '12px',
                  color: '#f8fafc',
                }}
                formatter={(value: unknown, _name, item) => {
                  const row = item?.payload as (typeof timelineChartData)[number] | undefined;
                  if (!row || !row.hasData) return ['Unavailable', 'CPCB NAQI'];
                  return [`${value} (${row.categoryLabel})`, 'CPCB NAQI'];
                }}
                labelFormatter={(label) => {
                  const row = timelineChartData.find((d) => d.hourLabel === label);
                  const markers: string[] = [];
                  if (row?.origCount) markers.push(`${row.origCount} original`);
                  if (row?.optCount) markers.push(`${row.optCount} active/optimised`);
                  return markers.length > 0 ? `${label} · ${markers.join(' · ')}` : String(label);
                }}
              />
              <Bar dataKey="aqi" radius={[4, 4, 0, 0]}>
                {timelineChartData.map((entry) => (
                  <Cell
                    key={entry.hourLabel}
                    fill={entry.accentHex}
                    fillOpacity={!entry.hasData ? 0.25 : entry.inWindow ? 0.92 : 0.35}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Scheduled Block Strip */}
        {sortedActivities.length > 0 && (
          <div className="flex flex-wrap items-center gap-3 border-t border-slate-800 pt-3 text-[11px] text-slate-300">
            <span className="font-semibold text-slate-400">Scheduled Slots:</span>
            {sortedActivities.map((act) => {
              const sug = suggestions.find((s) => s.activityId === act.id);
              const applied = sug && (sug.status === 'accepted' || sug.status === 'modified');
              const shownTime = applied ? sug.suggestedTime : act.timeSlot;
              const shifted = applied && sug.suggestedTime !== act.timeSlot;
              return (
                <span key={act.id} className="font-mono tabular-nums text-slate-200">
                  <span className={shifted ? 'text-emerald-300 font-bold' : 'text-cyan-300'}>
                    {shownTime}
                  </span>{' '}
                  {act.title.slice(0, 26)}
                  {act.title.length > 26 ? '…' : ''}
                </span>
              );
            })}
          </div>
        )}
      </div>

      {/* Analysis Results, Recommendation Cards & Side-by-Side Schedule Comparison */}
      {suggestions.length > 0 && (
        <div className="space-y-6">
          {evaluatedContextKey && evaluatedContextKey !== currentContextKey && (
            <div
              role="status"
              className="flex flex-col gap-2 rounded-2xl border border-amber-400/35 bg-amber-500/10 p-4 text-xs text-amber-100 sm:flex-row sm:items-center sm:justify-between"
            >
              <span>
                Schedule items, active city, or data source changed to{' '}
                <strong className="text-white">
                  {selectedCity.city} ({scenarioLabel})
                </strong>
                . Re-run analysis to refresh NAQI differences and recommendations.
              </span>
              <button
                type="button"
                onClick={handleRunLocalPlan}
                className="shrink-0 whitespace-nowrap rounded-lg bg-amber-300 px-3 py-1.5 font-bold text-slate-950 hover:bg-amber-200 cursor-pointer"
              >
                Refresh for {selectedCity.city}
              </button>
            </div>
          )}

          {/* Plan Summary + Bulk Controls */}
          <div className="flex flex-col gap-3 rounded-2xl border border-emerald-400/25 bg-emerald-950/20 p-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="font-mono text-xs font-semibold text-emerald-300">
                {planSource === 'gemini'
                  ? 'Gemini AI Daily Plan Analysis'
                  : 'Quick Pattern Rule Analysis'}
                {' · '}
                <span className="tabular-nums text-cyan-300">
                  {acceptedCount}/{suggestions.length} accepted or modified
                </span>
              </p>
              <p className="mt-1 text-sm text-slate-200">{planSummary}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleAcceptAllFlexible}
                className="inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-200 hover:bg-emerald-500/25 cursor-pointer"
              >
                <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Accept Suggestions</span>
              </button>
              <button
                type="button"
                onClick={handleRestoreOriginalSchedule}
                className="inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-600 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-slate-500 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Restore Original Schedule</span>
              </button>
            </div>
          </div>

          {/* Side-by-Side Original vs Optimised Schedule Comparison View */}
          {scheduleComparison && (
            <div className="bw-glass-card rounded-2xl border border-slate-700/60 p-5 space-y-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="font-display text-base font-bold text-white">
                    Original vs. Optimised Schedule Comparison
                  </h3>
                  <p className="text-xs text-slate-400">
                    Reflects accepted and custom-edited recommendations alongside unchanged or fixed activities.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-4 font-mono text-xs tabular-nums">
                  <span>
                    Original Avg Slot NAQI:{' '}
                    <strong className="text-slate-200">
                      {scheduleComparison.origAvg !== null
                        ? scheduleComparison.origAvg
                        : 'Unavailable'}
                    </strong>
                  </span>
                  <span>
                    Optimised Avg Slot NAQI:{' '}
                    <strong
                      className={
                        scheduleComparison.optAvg !== null &&
                        scheduleComparison.origAvg !== null &&
                        scheduleComparison.optAvg < scheduleComparison.origAvg
                          ? 'text-emerald-300'
                          : 'text-cyan-300'
                      }
                    >
                      {scheduleComparison.optAvg !== null
                        ? scheduleComparison.optAvg
                        : 'Unavailable'}
                    </strong>
                  </span>
                  <span className="text-slate-400">
                    Fixed Commitments Preserved:{' '}
                    <strong className="text-emerald-300">
                      {scheduleComparison.fixedTimesIntact
                        ? `Yes (${scheduleComparison.fixedTotal})`
                        : 'User-overridden'}
                    </strong>
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {/* Original Schedule Column */}
                <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-4 space-y-2.5">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                    <span className="font-mono text-xs font-bold uppercase tracking-wider text-slate-400">
                      Original Schedule
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {scheduleComparison.rows.length} activities
                    </span>
                  </div>
                  {scheduleComparison.rows.map(({ activity, suggestion }) => {
                    const cat =
                      suggestion.originalAqi !== null
                        ? getAqiCategory(suggestion.originalAqi)
                        : null;
                    return (
                      <div
                        key={activity.id}
                        className="flex items-center justify-between gap-3 border-b border-slate-800/60 pb-2 last:border-b-0 last:pb-0 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-white truncate">
                            <span className="font-mono tabular-nums text-slate-300">
                              {suggestion.originalTime}
                            </span>{' '}
                            · {suggestion.originalTitle}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {ENV_LABELS[suggestion.originalEnvironment]} ·{' '}
                            {TRANSPORT_LABELS[suggestion.originalTransport]} ·{' '}
                            {activity.timeConstraint === 'fixed' ? 'Fixed' : 'Flexible'}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 font-mono font-bold tabular-nums ${
                            cat ? cat.textClass : 'text-amber-300'
                          }`}
                        >
                          {suggestion.originalAqi !== null
                            ? `NAQI ${suggestion.originalAqi}`
                            : 'Unavailable'}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Optimised Active Schedule Column */}
                <div className="rounded-xl border border-emerald-400/25 bg-slate-900/80 p-4 space-y-2.5">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                    <span className="font-mono text-xs font-bold uppercase tracking-wider text-emerald-300">
                      Optimised Active Schedule
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {scheduleComparison.appliedCount} applied
                    </span>
                  </div>
                  {scheduleComparison.optimizedSorted.map(
                    ({
                      activity,
                      suggestion,
                      isApplied,
                      effectiveTime,
                      effectiveEnv,
                      effectiveTransport,
                      effectiveAqi,
                      effectiveTitle,
                    }) => {
                      const cat =
                        effectiveAqi !== null ? getAqiCategory(effectiveAqi) : null;
                      const changed =
                        isApplied &&
                        (effectiveTime !== suggestion.originalTime ||
                          effectiveEnv !== suggestion.originalEnvironment ||
                          effectiveTransport !== suggestion.originalTransport);
                      return (
                        <div
                          key={activity.id}
                          className="flex items-center justify-between gap-3 border-b border-slate-800/60 pb-2 last:border-b-0 last:pb-0 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-white truncate">
                              <span
                                className={`font-mono tabular-nums ${
                                  changed ? 'text-emerald-300' : 'text-cyan-300'
                                }`}
                              >
                                {effectiveTime}
                              </span>{' '}
                              · {effectiveTitle}
                            </p>
                            <p className="text-[11px] text-slate-400">
                              {ENV_LABELS[effectiveEnv]} · {TRANSPORT_LABELS[effectiveTransport]} ·{' '}
                              <span className={changed ? 'text-emerald-300' : 'text-slate-400'}>
                                {changed
                                  ? suggestion.status === 'modified'
                                    ? 'Custom Edited'
                                    : 'Optimised'
                                  : isApplied
                                  ? 'Confirmed'
                                  : suggestion.status === 'rejected'
                                  ? 'Kept Original'
                                  : 'Pending Review'}
                              </span>
                            </p>
                          </div>
                          <span
                            className={`shrink-0 font-mono font-bold tabular-nums ${
                              cat ? cat.textClass : 'text-amber-300'
                            }`}
                          >
                            {effectiveAqi !== null ? `NAQI ${effectiveAqi}` : 'Unavailable'}
                          </span>
                        </div>
                      );
                    }
                  )}
                </div>
              </div>

              <div className="flex items-start gap-2 border-t border-slate-800 pt-3 text-[11px] text-slate-400">
                <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden="true" />
                <span>
                  Note: Selecting a lower-NAQI time slot or enclosed transport reduces relative ambient exposure potential, but does <strong className="text-slate-200">not guarantee that any hour is safe</strong>, nor does BreatheWise measure your actual inhaled pollution dose or personal medical risk.
                </span>
              </div>
            </div>
          )}

          {/* Individual AI Recommendation Cards */}
          <div className="space-y-4">
            {suggestions.map((s) => {
              const origCat = s.originalAqi !== null ? getAqiCategory(s.originalAqi) : null;
              const sugCat = s.suggestedAqi !== null ? getAqiCategory(s.suggestedAqi) : null;
              const deltaMeta = formatAqiDelta(s.aqiDelta);
              const confMeta = CONFIDENCE_TEXT_STYLES[s.confidenceLevel];
              const isEditing = editingSuggestionId === s.activityId;
              const fixedTimeModifiedInEdit =
                isEditing && s.isFixedConstraint && editTime !== s.originalTime;

              return (
                <article
                  key={s.activityId}
                  className={`bw-glass-card rounded-2xl border p-5 space-y-4 ${
                    s.status === 'accepted' || s.status === 'modified'
                      ? 'border-emerald-400/45'
                      : s.status === 'rejected'
                      ? 'border-slate-700 opacity-75'
                      : 'border-slate-700/70'
                  }`}
                >
                  {/* Card Meta Header */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`font-semibold ${PRIORITY_TEXT_STYLES[s.priority]}`}>
                        {PRIORITY_LABELS[s.priority]}
                      </span>
                      <span className="text-slate-500">·</span>
                      <span className="text-slate-300">
                        {s.isFixedConstraint ? 'Fixed Time Commitment' : 'Flexible Slot'}
                      </span>
                      <span className="text-slate-500">·</span>
                      <span className={`font-mono font-semibold ${confMeta.textClass}`}>
                        {confMeta.label}
                      </span>
                    </div>

                    <div className="font-mono font-bold tabular-nums">
                      AQI Difference:{' '}
                      <span className={deltaMeta.toneClass}>{deltaMeta.text}</span>
                    </div>
                  </div>

                  {/* Side-by-Side Original vs Suggested Comparison */}
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-11 lg:items-center">
                    <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-3.5 lg:col-span-5">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                        Original Activity Time
                      </span>
                      <p className="mt-1 font-display text-sm font-bold text-white">
                        <span className="font-mono tabular-nums">{s.originalTime}</span> ·{' '}
                        {s.originalTitle}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        {ENV_LABELS[s.originalEnvironment]} ·{' '}
                        {TRANSPORT_LABELS[s.originalTransport]} ·{' '}
                        {s.originalAqi !== null && origCat ? (
                          <span className={`font-mono font-semibold tabular-nums ${origCat.textClass}`}>
                            Slot NAQI {s.originalAqi} ({origCat.shortLabel})
                          </span>
                        ) : (
                          <span className="font-mono font-semibold text-amber-300">
                            NAQI Data Unavailable
                          </span>
                        )}
                      </p>
                    </div>

                    <div className="hidden lg:flex lg:col-span-1 justify-center">
                      <ArrowRight className="h-5 w-5 text-cyan-400" aria-hidden="true" />
                    </div>

                    <div className="rounded-xl border border-cyan-400/30 bg-slate-900/90 p-3.5 lg:col-span-5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] uppercase tracking-wider text-cyan-300">
                          Suggested Alternative Time &amp; Mode
                        </span>
                        {s.status !== 'pending' && (
                          <span
                            className={`font-mono text-[10px] font-bold uppercase ${
                              s.status === 'rejected' ? 'text-slate-400' : 'text-emerald-300'
                            }`}
                          >
                            {s.status}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 font-display text-sm font-bold text-white">
                        <span className="font-mono tabular-nums">{s.suggestedTime}</span> ·{' '}
                        {s.suggestedTitle}
                      </p>
                      <p className="mt-1 text-xs text-slate-300">
                        {ENV_LABELS[s.suggestedEnvironment]} ·{' '}
                        {TRANSPORT_LABELS[s.suggestedTransport]} ·{' '}
                        {s.suggestedAqi !== null && sugCat ? (
                          <span className={`font-mono font-semibold tabular-nums ${sugCat.textClass}`}>
                            Slot NAQI {s.suggestedAqi} ({sugCat.shortLabel})
                          </span>
                        ) : (
                          <span className="font-mono font-semibold text-amber-300">
                            NAQI Data Unavailable
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  {/* Explanation Grid */}
                  <div className="grid grid-cols-1 gap-3 border-t border-slate-800 pt-3.5 text-xs md:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <span className="font-semibold text-cyan-300">Reason for Suggestion:</span>
                      <p className="mt-1 leading-relaxed text-slate-300">{s.reason}</p>
                    </div>
                    <div>
                      <span className="font-semibold text-amber-300">Estimated Time Trade-off:</span>
                      <p className="mt-1 leading-relaxed text-slate-300">{s.timeTradeOff}</p>
                    </div>
                    <div>
                      <span className="font-semibold text-emerald-300">
                        Relative Exposure Comparison:
                      </span>
                      <p className="mt-1 leading-relaxed text-slate-300">
                        {s.exposureComparison}
                      </p>
                    </div>
                    <div>
                      <span className="font-semibold text-slate-200">
                        Confidence &amp; Data Quality:
                      </span>
                      <p className="mt-1 leading-relaxed text-slate-300">{s.confidenceReason}</p>
                      <p className="mt-1 text-[11px] text-slate-400">{s.dataQualityNote}</p>
                    </div>
                  </div>

                  {s.practicalAlternatives.length > 0 && (
                    <div className="rounded-xl border border-slate-800 bg-slate-950/65 p-3 text-xs">
                      <span className="font-semibold text-white">Practical Alternatives:</span>
                      <ul className="mt-1 list-disc space-y-1 pl-4 text-slate-300">
                        {s.practicalAlternatives.map((alt, i) => (
                          <li key={i}>{alt}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Explainable AI (XAI) Deep-Dive Rationale */}
                  <div className="border-t border-slate-800/80 pt-3">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedXaiId((prev) => (prev === s.activityId ? null : s.activityId))
                      }
                      className="flex w-full items-center justify-between rounded-xl border border-cyan-400/25 bg-cyan-500/10 px-3.5 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/15 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <Sparkles className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
                        <span>Why this recommendation? (Explainable AI Breakdown)</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] text-cyan-300">
                        <span>{expandedXaiId === s.activityId ? 'Hide Analysis' : 'Inspect Rationale'}</span>
                        {expandedXaiId === s.activityId ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </div>
                    </button>

                    {expandedXaiId === s.activityId && (
                      <div className="mt-3 rounded-xl border border-cyan-400/20 bg-slate-950/85 p-4 space-y-3.5 text-xs text-slate-300">
                        {/* Dimension 1: Timing & Atmospheric Rationale */}
                        <div className="space-y-1">
                          <span className="font-semibold text-white flex items-center gap-1.5">
                            <Clock className="h-3.5 w-3.5 text-cyan-400" />
                            <span>1. Why {s.suggestedTime} was Selected:</span>
                          </span>
                          <p className="pl-5 leading-relaxed text-slate-300">
                            {s.suggestedTime !== s.originalTime ? (
                              <>
                                Shifted from <strong className="text-white">{s.originalTime}</strong> to{' '}
                                <strong className="text-white">{s.suggestedTime}</strong> to avoid diurnal surface accumulation (such as morning/evening boundary layer inversions) and align with maximum thermal solar mixing, where ambient particulates disperse.
                              </>
                            ) : (
                              <>
                                Retained in original slot <strong className="text-white">{s.suggestedTime}</strong> due to fixed user commitment constraints or because this slot already coincides with an optimal relative exposure window.
                              </>
                            )}
                          </p>
                        </div>

                        {/* Dimension 2: Estimated AQI Influence */}
                        <div className="space-y-1">
                          <span className="font-semibold text-white flex items-center gap-1.5">
                            <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
                            <span>2. How Estimated AQI Influenced the Recommendation:</span>
                          </span>
                          <p className="pl-5 leading-relaxed text-slate-300">
                            {s.originalAqi !== null && s.suggestedAqi !== null ? (
                              <>
                                Evaluated slot NAQI changed from <strong className="text-white">{s.originalAqi}</strong> to{' '}
                                <strong className="text-white">{s.suggestedAqi}</strong> (a{' '}
                                <span className={deltaMeta.toneClass}>{deltaMeta.text}</span> shift). This estimated drop reduces the particulate dose inhaled during moderate-to-vigorous activity.
                              </>
                            ) : (
                              <>
                                Estimated AQI influence is bounded by available diurnal data points; protective setting/transport adaptations were recommended based on city baseline conditions.
                              </>
                            )}
                          </p>
                        </div>

                        {/* Dimension 3: Setting Analysis */}
                        <div className="space-y-1">
                          <span className="font-semibold text-white flex items-center gap-1.5">
                            <MapPin className="h-3.5 w-3.5 text-cyan-400" />
                            <span>3. Setting &amp; Environment ({ENV_LABELS[s.suggestedEnvironment]}):</span>
                          </span>
                          <p className="pl-5 leading-relaxed text-slate-300">
                            {s.suggestedEnvironment === 'indoors'
                              ? 'Indoors: Air-conditioned or filtered interior rooms provide an estimated 40–70% reduction in fine PM2.5 infiltration compared to direct roadside exposure.'
                              : s.suggestedEnvironment === 'mixed_transit'
                              ? 'Mixed Transit: Metro rail, air-conditioned bus, or closed-cabin vehicles shield commuters from direct tailpipe exhaust and resuspended PM10 street dust.'
                              : 'Outdoors: Preserves open-air activity when diurnal dispersion allows, combined with recommended respiratory precautions.'}
                          </p>
                        </div>

                        {/* Dimension 4: Preference & Constraint Alignment */}
                        <div className="space-y-1">
                          <span className="font-semibold text-white flex items-center gap-1.5">
                            <Check className="h-3.5 w-3.5 text-amber-300" />
                            <span>4. Constraint &amp; Preference Alignment:</span>
                          </span>
                          <p className="pl-5 leading-relaxed text-slate-300">
                            {s.isFixedConstraint
                              ? 'Fixed Time Commitment: Recommendation strictly preserves your mandatory appointment schedule (no time-shift forced) and focuses exclusively on transit route, enclosed cabin, or N95 protective adaptations.'
                              : 'Flexible Slot: Flexible activity hours permitted repositioning the task to the cleanest available window within your active daylight availability window.'}
                          </p>
                        </div>

                        {/* Dimension 5: Multi-dimensional Trade-offs */}
                        <div className="space-y-1">
                          <span className="font-semibold text-white flex items-center gap-1.5">
                            <AlertCircle className="h-3.5 w-3.5 text-rose-300" />
                            <span>5. Multi-Dimensional Trade-off Matrix:</span>
                          </span>
                          <div className="pl-5 grid grid-cols-1 gap-2 sm:grid-cols-3 pt-1">
                            <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-2 text-[11px]">
                              <span className="font-semibold text-amber-300">Time Cost:</span>
                              <p className="mt-0.5 text-slate-300">{s.timeTradeOff}</p>
                            </div>
                            <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-2 text-[11px]">
                              <span className="font-semibold text-cyan-300">Convenience:</span>
                              <p className="mt-0.5 text-slate-300">{s.practicalAlternatives.length > 0 ? s.practicalAlternatives[0] : 'Adjusts routine slightly for protection'}</p>
                            </div>
                            <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-2 text-[11px]">
                              <span className="font-semibold text-emerald-300">Exposure Reduction:</span>
                              <p className="mt-0.5 text-slate-300">{s.exposureComparison}</p>
                            </div>
                          </div>
                        </div>

                        {/* Dimension 6: Qualitative Confidence */}
                        <div className="border-t border-slate-800/80 pt-2 flex items-center justify-between text-[11px]">
                          <div className="flex items-center gap-1.5">
                            <span className="text-slate-400">Confidence Assessment:</span>
                            <span className={`font-mono font-bold ${confMeta.textClass}`}>
                              {confMeta.label}
                            </span>
                          </div>
                          <span className="text-slate-500 font-mono">
                            Data Basis: {s.dataQualityNote}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Inline Edit Suggestion Form */}
                  {isEditing && (
                    <div className="rounded-xl border border-cyan-400/35 bg-slate-950 p-3.5 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-cyan-200">
                          Edit Suggested Time &amp; Setting
                        </p>
                        {s.isFixedConstraint && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-amber-300">
                            <Clock className="h-3 w-3" aria-hidden="true" />
                            <span>Fixed commitment</span>
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
                        <div>
                          <label className="mb-1 block text-[11px] text-slate-400">Time</label>
                          <select
                            value={editTime}
                            onChange={(e) => {
                              setEditTime(e.target.value);
                              setConfirmFixedOverride(false);
                            }}
                            className="min-h-[36px] w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-white"
                          >
                            {PLANNER_TIME_SLOTS.map((t) => {
                              const pt = lookupHourlySlotExact(hourlyTrend, t);
                              return (
                                <option key={t} value={t}>
                                  {t} ({pt ? `NAQI ${pt.aqi}` : 'Unavailable'})
                                </option>
                              );
                            })}
                          </select>
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] text-slate-400">Setting</label>
                          <select
                            value={editEnv}
                            onChange={(e) =>
                              setEditEnv(
                                e.target.value as 'outdoors' | 'mixed_transit' | 'indoors'
                              )
                            }
                            className="min-h-[36px] w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-white"
                          >
                            <option value="outdoors">Outdoors</option>
                            <option value="mixed_transit">Mixed Transit</option>
                            <option value="indoors">Indoors</option>
                          </select>
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] text-slate-400">Transport</label>
                          <select
                            value={editEnv === 'indoors' ? 'none_indoor' : editTransport}
                            disabled={editEnv === 'indoors'}
                            onChange={(e) =>
                              setEditTransport(e.target.value as PlannerTransportMethod)
                            }
                            className="min-h-[36px] w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-white disabled:opacity-50"
                          >
                            {(Object.keys(TRANSPORT_LABELS) as PlannerTransportMethod[]).map(
                              (k) => (
                                <option key={k} value={k}>
                                  {TRANSPORT_LABELS[k]}
                                </option>
                              )
                            )}
                          </select>
                        </div>
                      </div>

                      {fixedTimeModifiedInEdit && (
                        <label className="flex items-start gap-2 rounded-lg border border-amber-400/35 bg-amber-500/10 p-2.5 text-xs text-amber-200 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={confirmFixedOverride}
                            onChange={(e) => setConfirmFixedOverride(e.target.checked)}
                            className="mt-0.5 accent-amber-400"
                          />
                          <span>
                            I explicitly approve shifting this fixed commitment from{' '}
                            <strong className="font-mono">{s.originalTime}</strong> to{' '}
                            <strong className="font-mono">{editTime}</strong>.
                          </span>
                        </label>
                      )}

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={fixedTimeModifiedInEdit && !confirmFixedOverride}
                          onClick={() => saveModification(s)}
                          className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-45 cursor-pointer"
                        >
                          Save Changes
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingSuggestionId(null);
                            setConfirmFixedOverride(false);
                          }}
                          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-300 hover:text-white cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Accept / Edit / Reject Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-3">
                    <p className="text-[11px] text-slate-400">
                      <strong className="text-slate-200">Tip:</strong> {s.practicalTip}
                    </p>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => updateSuggestionStatus(s.activityId, 'accepted')}
                        className={`inline-flex min-h-[34px] items-center gap-1 whitespace-nowrap rounded-lg px-3 py-1 text-xs font-bold cursor-pointer ${
                          s.status === 'accepted'
                            ? 'bg-emerald-500 text-slate-950'
                            : 'border border-emerald-400/35 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20'
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Accept</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => startModifying(s)}
                        className="inline-flex min-h-[34px] items-center gap-1 whitespace-nowrap rounded-lg border border-cyan-400/35 bg-cyan-500/10 px-3 py-1 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20 cursor-pointer"
                      >
                        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Edit</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => updateSuggestionStatus(s.activityId, 'rejected')}
                        className={`inline-flex min-h-[34px] items-center gap-1 whitespace-nowrap rounded-lg px-3 py-1 text-xs font-medium cursor-pointer ${
                          s.status === 'rejected'
                            ? 'bg-slate-700 text-white'
                            : 'border border-slate-700 bg-slate-900 text-slate-300 hover:text-white'
                        }`}
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Reject</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
