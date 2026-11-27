import { useState } from 'react';
import { AlertTriangle, Plus, X } from 'lucide-react';
import { ChoiceOption, ChoiceSetting, TimeConstraintFit, TradeOffScenario } from '../types/simulator';

interface CustomScenarioModalProps {
  isOpen: boolean;
  defaultCityId: string;
  onClose: () => void;
  onCreateScenario: (scenario: TradeOffScenario) => void;
}

interface EditableOptionDraft {
  slotLabel: string;
  title: string;
  estimatedMinutes: number;
  departureTime: string;
  setting: ChoiceSetting;
  convenienceScore: number;
  timeConstraint: TimeConstraintFit;
  whatYouGain: string;
  whatYouTradeOff: string;
}

const INITIAL_DRAFTS: EditableOptionDraft[] = [
  {
    slotLabel: 'Option A',
    title: 'Go at planned peak time',
    estimatedMinutes: 35,
    departureTime: '08:00',
    setting: 'outdoors',
    convenienceScore: 5,
    timeConstraint: 'on_time',
    whatYouGain: 'Fits existing daily schedule with zero delay.',
    whatYouTradeOff: 'Higher roadside dust and peak rush-hour exposure.',
  },
  {
    slotLabel: 'Option B',
    title: 'Delay to midday window',
    estimatedMinutes: 30,
    departureTime: '14:00',
    setting: 'outdoors',
    convenienceScore: 3,
    timeConstraint: 'flexible',
    whatYouGain: 'Takes advantage of afternoon dispersion.',
    whatYouTradeOff: 'Requires schedule flexibility and warmer sun.',
  },
  {
    slotLabel: 'Option C',
    title: 'Switch to enclosed / indoor alternative',
    estimatedMinutes: 45,
    departureTime: '08:00',
    setting: 'indoors',
    convenienceScore: 4,
    timeConstraint: 'on_time',
    whatYouGain: 'Reduces direct outdoor particulate contact substantially.',
    whatYouTradeOff: 'Trades open-air route or adds slight transit time.',
  },
];

export function CustomScenarioModal({
  isOpen,
  defaultCityId,
  onClose,
  onCreateScenario,
}: CustomScenarioModalProps) {
  const [scenarioTitle, setScenarioTitle] = useState('');
  const [constraintNote, setConstraintNote] = useState('');
  const [drafts, setDrafts] = useState<EditableOptionDraft[]>(INITIAL_DRAFTS);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const updateDraft = <K extends keyof EditableOptionDraft>(
    index: number,
    field: K,
    value: EditableOptionDraft[K]
  ) => {
    setDrafts((prev) =>
      prev.map((item, i) => (i === index ? { ...item, [field]: value } : item))
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = scenarioTitle.trim();
    if (cleanTitle.length < 3) {
      setErrorMsg('Please enter a scenario title (at least 3 characters).');
      return;
    }

    for (const d of drafts) {
      if (d.title.trim().length < 2) {
        setErrorMsg(`Please enter a label for ${d.slotLabel}.`);
        return;
      }
      if (!Number.isFinite(d.estimatedMinutes) || d.estimatedMinutes < 5 || d.estimatedMinutes > 300) {
        setErrorMsg(`Estimated minutes for ${d.slotLabel} must be between 5 and 300.`);
        return;
      }
    }

    const builtOptions: ChoiceOption[] = drafts.map((d, idx) => ({
      id: `custom-opt-${idx}-${Date.now()}`,
      slotLabel: d.slotLabel,
      title: d.title.trim(),
      summary: `${d.setting === 'indoors' ? 'Indoors' : d.setting === 'mixed_transit' ? 'Mixed transit' : 'Outdoors'} · ${d.estimatedMinutes} min at ${d.departureTime}`,
      estimatedMinutes: d.estimatedMinutes,
      departureTime: d.departureTime,
      setting: d.setting,
      convenienceScore: d.convenienceScore,
      timeConstraint: d.timeConstraint,
      whatYouGain: d.whatYouGain.trim() || 'Matches your chosen custom priority.',
      whatYouTradeOff: d.whatYouTradeOff.trim() || 'Requires balancing time against outdoor air contact.',
      practicalStep:
        d.setting === 'outdoors'
          ? 'Consider a snug N95 mask on dusty corridors and step away from idling traffic.'
          : 'Keep roadside windows shut and ventilate when outdoor conditions ease.',
    }));

    const newScenario: TradeOffScenario = {
      id: `custom-${Date.now()}`,
      category: 'custom',
      categoryLabel: 'Custom Scenario',
      title: cleanTitle,
      contextDescription: 'User-defined daily trade-off scenario evaluated against active city simulated patterns.',
      defaultCityId,
      timeConstraintLabel: constraintNote.trim() || 'Custom user constraint',
      options: builtOptions,
    };

    setErrorMsg(null);
    onCreateScenario(newScenario);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="custom-scenario-heading"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="bw-surface-gradient max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-cyan-400/25 p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <h2
              id="custom-scenario-heading"
              className="font-display text-xl font-bold text-white"
            >
              Create Custom Scenario
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Define any Indian urban decision and customize all 3 options to compare their trade-offs live.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close custom scenario builder"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="custom-title" className="mb-1 block text-xs font-medium text-slate-200">
                Scenario Title
              </label>
              <input
                id="custom-title"
                type="text"
                value={scenarioTitle}
                onChange={(e) => {
                  setScenarioTitle(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="e.g., Coaching class commute in Koramangala"
                className="min-h-[42px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-cyan-400/60 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="custom-constraint" className="mb-1 block text-xs font-medium text-slate-200">
                Key Time Constraint (Optional)
              </label>
              <input
                id="custom-constraint"
                type="text"
                value={constraintNote}
                onChange={(e) => setConstraintNote(e.target.value)}
                placeholder="e.g., Must reach before 18:30 batch"
                className="min-h-[42px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-cyan-400/60 focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-4">
            {drafts.map((draft, idx) => (
              <div
                key={draft.slotLabel}
                className="rounded-xl border border-slate-800 bg-slate-950/80 p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-cyan-300">
                    {draft.slotLabel}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                  <div className="sm:col-span-5">
                    <label className="mb-1 block text-[11px] text-slate-400">Option Name</label>
                    <input
                      type="text"
                      value={draft.title}
                      onChange={(e) => updateDraft(idx, 'title', e.target.value)}
                      className="min-h-[38px] w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[11px] text-slate-400">Minutes</label>
                    <input
                      type="number"
                      min={5}
                      max={300}
                      value={draft.estimatedMinutes}
                      onChange={(e) =>
                        updateDraft(idx, 'estimatedMinutes', Number(e.target.value) || 15)
                      }
                      className="min-h-[38px] w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-white"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[11px] text-slate-400">Time</label>
                    <select
                      value={draft.departureTime}
                      onChange={(e) => updateDraft(idx, 'departureTime', e.target.value)}
                      className="min-h-[38px] w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 font-mono text-xs text-white"
                    >
                      {['06:00', '08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00'].map(
                        (t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        )
                      )}
                    </select>
                  </div>

                  <div className="sm:col-span-3">
                    <label className="mb-1 block text-[11px] text-slate-400">Setting</label>
                    <select
                      value={draft.setting}
                      onChange={(e) => updateDraft(idx, 'setting', e.target.value as ChoiceSetting)}
                      className="min-h-[38px] w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-white"
                    >
                      <option value="outdoors">Outdoors</option>
                      <option value="mixed_transit">Mixed Transit</option>
                      <option value="indoors">Indoors</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">
                      Convenience (1 Low – 5 High)
                    </label>
                    <input
                      type="range"
                      min={1}
                      max={5}
                      value={draft.convenienceScore}
                      onChange={(e) =>
                        updateDraft(idx, 'convenienceScore', Number(e.target.value))
                      }
                      className="w-full accent-cyan-400"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">Main Trade-off</label>
                    <input
                      type="text"
                      value={draft.whatYouTradeOff}
                      onChange={(e) => updateDraft(idx, 'whatYouTradeOff', e.target.value)}
                      className="min-h-[36px] w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-white"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          {errorMsg && (
            <p role="alert" className="flex items-center gap-1.5 text-xs text-amber-300">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{errorMsg}</span>
            </p>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-slate-800 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 cursor-pointer"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Launch Custom Scenario</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
