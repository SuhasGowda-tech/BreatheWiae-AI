import { EvaluatedChoiceOption, PreferencePriority } from '../types/simulator';

interface DecisionGraphProps {
  options: EvaluatedChoiceOption[];
  selectedOptionId: string;
  preference: PreferencePriority;
  onSelectOption: (id: string) => void;
}

export function DecisionGraph({
  options,
  selectedOptionId,
  preference,
  onSelectOption,
}: DecisionGraphProps) {
  const bestFit = [...options].sort((a, b) => b.overallFitScore - a.overallFitScore)[0];

  const width = 460;
  const height = 280;
  const padL = 52;
  const padR = 26;
  const padT = 26;
  const padB = 42;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const toX = (val: number) => padL + (Math.min(100, Math.max(0, val)) / 100) * plotW;
  const toY = (val: number) => padT + plotH - (Math.min(100, Math.max(0, val)) / 100) * plotH;

  const midX = toX(55);
  const midY = toY(55);

  const optionColors: Record<string, string> = {
    'Option A': '#f59e0b',
    'Option B': '#22c55e',
    'Option C': '#22d3ee',
  };

  return (
    <article
      id="graph"
      aria-labelledby="decision-graph-heading"
      className="bw-glass-card rounded-2xl border border-slate-700/60 p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <h2
            id="decision-graph-heading"
            className="font-display text-lg font-bold text-white"
          >
            Visual Trade-Off Graph
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Plots Time &amp; Convenience vs. Relative Exposure Index (simplified illustrative comparison — click any node)
          </p>
        </div>
        <span className="font-mono text-xs text-cyan-300">
          Priority:{' '}
          {preference === 'time'
            ? 'Time First'
            : preference === 'exposure'
            ? 'Lower Exposure'
            : 'Balanced'}
        </span>
      </div>

      {/* Quadrant Scatter Plot */}
      <div className="mt-4">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-64 w-full select-none overflow-visible"
          role="img"
          aria-label="Decision trade-off quadrant plotting time efficiency vs simplified relative lower exposure"
        >
          <rect
            x={midX}
            y={padT}
            width={padL + plotW - midX}
            height={midY - padT}
            fill="rgba(34, 211, 238, 0.08)"
            rx="4"
          />
          <text
            x={padL + plotW - 8}
            y={padT + 14}
            textAnchor="end"
            className="fill-cyan-300/85 font-mono text-[10px]"
          >
            Sweet Spot (Fast + Lower Exposure)
          </text>

          <rect
            x={padL}
            y={padT}
            width={plotW}
            height={plotH}
            fill="none"
            stroke="rgba(148, 163, 184, 0.2)"
          />
          <line
            x1={midX}
            x2={midX}
            y1={padT}
            y2={padT + plotH}
            stroke="rgba(148, 163, 184, 0.2)"
            strokeDasharray="4 4"
          />
          <line
            x1={padL}
            x2={padL + plotW}
            y1={midY}
            y2={midY}
            stroke="rgba(148, 163, 184, 0.2)"
            strokeDasharray="4 4"
          />

          <text
            x={padL + plotW / 2}
            y={height - 10}
            textAnchor="middle"
            className="fill-slate-400 font-mono text-[10px]"
          >
            Time &amp; Convenience Efficiency →
          </text>
          <text
            x={14}
            y={padT + plotH / 2}
            textAnchor="middle"
            transform={`rotate(-90 14 ${padT + plotH / 2})`}
            className="fill-slate-400 font-mono text-[10px]"
          >
            Relative Exposure Index →
          </text>

          {options.length >= 2 && (
            <polyline
              fill="none"
              stroke="rgba(226, 232, 240, 0.18)"
              strokeWidth="1.5"
              strokeDasharray="3 3"
              points={options
                .map((o) => `${toX(o.timeEfficiencyScore).toFixed(1)},${toY(o.lowerExposureScore).toFixed(1)}`)
                .join(' ')}
            />
          )}

          {options.map((opt) => {
            const cx = toX(opt.timeEfficiencyScore);
            const cy = toY(opt.lowerExposureScore);
            const isSelected = opt.id === selectedOptionId;
            const isBestFit = opt.id === bestFit?.id;
            const fill = optionColors[opt.slotLabel] ?? '#22c55e';

            return (
              <g
                key={opt.id}
                className="cursor-pointer"
                onClick={() => onSelectOption(opt.id)}
              >
                {isSelected && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={17}
                    fill="none"
                    stroke="#ffffff"
                    strokeWidth="1.75"
                    strokeDasharray="3 2"
                  />
                )}
                {isBestFit && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={13}
                    fill="none"
                    stroke={fill}
                    strokeOpacity="0.55"
                    strokeWidth="2"
                  />
                )}
                <circle
                  cx={cx}
                  cy={cy}
                  r={9}
                  fill={fill}
                  stroke="#070b12"
                  strokeWidth="2"
                />
                <text
                  x={cx}
                  y={cy - 14}
                  textAnchor="middle"
                  className="fill-white font-mono text-[11px] font-semibold"
                >
                  {opt.slotLabel.replace('Option ', '')} ({opt.overallFitScore})
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Paired Normalized Bar Breakdown */}
      <div className="mt-4 space-y-3 border-t border-slate-800 pt-4">
        {options.map((opt) => {
          const isSelected = opt.id === selectedOptionId;
          const isBestFit = opt.id === bestFit?.id;
          const dotColor = optionColors[opt.slotLabel] ?? '#22c55e';

          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onSelectOption(opt.id)}
              className={`block w-full rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                isSelected
                  ? 'border-cyan-400/50 bg-slate-900'
                  : 'border-slate-800 bg-slate-950/75 hover:border-slate-600'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="inline-block h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: dotColor }}
                  />
                  <span className="font-display font-semibold text-white">
                    {opt.slotLabel}: {opt.title}
                  </span>
                </div>
                <div className="flex items-center gap-2 font-mono tabular-nums">
                  {isBestFit && (
                    <span className="text-[11px] font-semibold text-emerald-300">
                      Preference Match
                    </span>
                  )}
                  <span className="font-bold text-white">{opt.overallFitScore}/100</span>
                </div>
              </div>

              <div className="mt-2.5 grid grid-cols-2 gap-3 text-[11px]">
                <div>
                  <div className="mb-1 flex justify-between text-slate-400">
                    <span>Time &amp; Convenience</span>
                    <span className="font-mono tabular-nums text-white">
                      {opt.timeEfficiencyScore}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-900">
                    <div
                      className="h-full rounded-full bg-amber-400 transition-all duration-300"
                      style={{ width: `${opt.timeEfficiencyScore}%` }}
                    />
                  </div>
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-slate-400">
                    <span>Exposure Index (Simplified)</span>
                    <span className="font-mono tabular-nums text-white">
                      {opt.lowerExposureScore}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-900">
                    <div
                      className="h-full rounded-full bg-cyan-400 transition-all duration-300"
                      style={{ width: `${opt.lowerExposureScore}%` }}
                    />
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </article>
  );
}
