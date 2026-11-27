import {
  BookOpen,
  CloudRain,
  Factory,
  Gauge,
  Microscope,
  ShieldCheck,
  Sun,
  Wind,
} from 'lucide-react';
import { ORDERED_AQI_TIERS, POLLUTANT_METADATA } from '../data/demoAirQualityData';
import { PollutantKey } from '../types/airQuality';

const URBAN_CAUSES = [
  {
    title: 'Vehicular Tailpipe Exhaust',
    detail:
      'Buses, trucks, older two-wheelers, and congested stop-and-go traffic emit NO₂, CO, ultrafine combustion soot (PM2.5), and volatile organic compounds.',
  },
  {
    title: 'Resuspended Road & Construction Dust',
    detail:
      'Dry unpaved road shoulders, metro/flyover works, and heavy tyres kick up coarse mineral particles (PM10) along busy arterial junctions.',
  },
  {
    title: 'Industrial, Power & Brick Corridors',
    detail:
      'Peri-urban boilers, diesel backup generators, and regional brick kilns release SO₂ and fine secondary aerosols that drift across city boundaries.',
  },
  {
    title: 'Winter Biomass & Waste Burning',
    detail:
      'Cool-season crop residue smoke, open waste burning, and solid-fuel heating sharply raise regional PM2.5 across northern plains.',
  },
];

const WEATHER_FACTORS = [
  {
    icon: Wind,
    title: 'Wind Speed & Sea Breezes',
    impact: 'Stronger winds (>12 km/h) dilute local tailpipe plumes quickly; calm air (<5 km/h) lets smoke stagnate near streets.',
  },
  {
    icon: CloudRain,
    title: 'Monsoon Rain Washout',
    impact: 'Raindrops physically scrub coarse PM10 and soluble gases out of the air, often dropping NAQI rapidly into Good/Satisfactory bands.',
  },
  {
    icon: Sun,
    title: 'Afternoon Solar Mixing vs. Ozone',
    impact: 'Midday warmth lifts the inversion lid and disperses PM2.5, though bright sunshine also fuels photochemical ground-level O₃ between 12:00–16:00.',
  },
  {
    icon: Factory,
    title: 'Winter Temperature Inversion',
    impact: 'Cool night surfaces trap cold air beneath warmer air above—acting like a lid that holds evening traffic and cooking smoke close to breathing height.',
  },
];

export function UnderstandYourAir() {
  const keys: PollutantKey[] = ['pm25', 'pm10', 'no2', 'so2', 'co', 'o3'];

  return (
    <section
      id="understand-air"
      aria-labelledby="understand-air-heading"
      className="space-y-6"
    >
      {/* Header */}
      <div className="bw-surface-gradient rounded-2xl border border-sky-400/15 p-5 sm:p-6">
        <div className="flex items-center gap-2 text-xs font-mono font-semibold text-cyan-300">
          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Understand Your Air · Indian CPCB NAQI Guide</span>
        </div>
        <h1
          id="understand-air-heading"
          className="mt-1.5 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl"
        >
          What AQI, PM2.5, PM10, and Weather Mean for Your Day
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-300">
          Plain-language reference explaining how India&apos;s Central Pollution Control Board (CPCB) National Air Quality Index works, why tiny particles matter more than total haze, and how urban weather reshapes hourly exposure.
        </p>
      </div>

      {/* 1. What is AQI + Visual Particle Scale (PM2.5 vs PM10 vs Human Hair) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <article className="bw-glass-card rounded-2xl border border-slate-700/60 p-5 sm:p-6 lg:col-span-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-400/30 bg-emerald-500/10 text-emerald-300">
              <Gauge className="h-4 w-4" aria-hidden="true" />
            </div>
            <h2 className="font-display text-lg font-bold text-white">
              What is the Indian CPCB AQI (NAQI)?
            </h2>
          </div>

          <p className="text-sm leading-relaxed text-slate-300">
            The <strong className="text-white">National Air Quality Index (NAQI)</strong> translates complex concentrations of up to 8 monitored pollutants into a single <strong className="text-emerald-300">0–500 scale</strong> across 6 color-coded categories.
          </p>

          <div className="rounded-xl border border-slate-700/60 bg-slate-950/70 p-4 space-y-2 text-xs text-slate-300">
            <p className="font-semibold text-cyan-300">How the single number is chosen:</p>
            <p className="leading-relaxed">
              Each pollutant (PM2.5, PM10, NO₂, SO₂, CO, O₃, etc.) is converted into its own 0–500 sub-index using CPCB linear breakpoints. The <strong className="text-white">highest sub-index</strong> becomes the overall AQI, and that pollutant is called the <strong className="text-white">Dominant Pollutant</strong>.
            </p>
            <p className="text-slate-400">
              Official CPCB calculation requires at least 3 valid pollutants, including at least one particulate measure (PM2.5 or PM10).
            </p>
          </div>
        </article>

        {/* PM2.5 vs PM10 Visual Scale */}
        <article className="bw-glass-card rounded-2xl border border-slate-700/60 p-5 sm:p-6 lg:col-span-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-cyan-400/30 bg-cyan-500/10 text-cyan-300">
              <Microscope className="h-4 w-4" aria-hidden="true" />
            </div>
            <h2 className="font-display text-lg font-bold text-white">
              What is PM2.5 vs. PM10? (Size Comparison)
            </h2>
          </div>

          <div className="rounded-xl border border-slate-700/60 bg-slate-950/70 p-4">
            <svg
              viewBox="0 0 460 118"
              className="h-28 w-full"
              role="img"
              aria-label="Visual scale comparison of a human hair strand at 70 micrometers versus PM10 at 10 micrometers and PM2.5 at 2.5 micrometers"
            >
              {/* Human Hair ~ 70 um */}
              <circle cx="72" cy="58" r="42" fill="rgba(148, 163, 184, 0.16)" stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="3 3" />
              <text x="72" y="55" textAnchor="middle" className="fill-slate-200 font-mono text-[10px] font-bold">
                ~70 µm
              </text>
              <text x="72" y="69" textAnchor="middle" className="fill-slate-400 font-sans text-[9px]">
                Human Hair
              </text>

              {/* PM10 ~ 10 um */}
              <circle cx="222" cy="58" r="16" fill="rgba(56, 189, 248, 0.22)" stroke="#38bdf8" strokeWidth="2" />
              <text x="222" y="92" textAnchor="middle" className="fill-sky-300 font-mono text-[10px] font-bold">
                PM10 (≤ 10 µm)
              </text>
              <text x="222" y="106" textAnchor="middle" className="fill-slate-400 font-sans text-[9px]">
                Road &amp; Construction Dust
              </text>

              {/* PM2.5 ~ 2.5 um */}
              <circle cx="372" cy="58" r="5" fill="#34d399" />
              <circle cx="372" cy="58" r="11" fill="none" stroke="rgba(52, 211, 153, 0.35)" strokeWidth="1.5" />
              <text x="372" y="92" textAnchor="middle" className="fill-emerald-300 font-mono text-[10px] font-bold">
                PM2.5 (≤ 2.5 µm)
              </text>
              <text x="372" y="106" textAnchor="middle" className="fill-slate-400 font-sans text-[9px]">
                Reaches Deep Lungs
              </text>
            </svg>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
            <div className="rounded-xl border border-emerald-500/20 bg-emerald-950/20 p-3">
              <p className="font-semibold text-emerald-300">PM2.5 — Fine Particulates</p>
              <p className="mt-1 leading-relaxed text-slate-300">
                1/30th the width of a human hair. Emitted by diesel/petrol exhaust and smoke; bypasses nose filters into deep lung tissue.
              </p>
            </div>
            <div className="rounded-xl border border-sky-500/20 bg-sky-950/20 p-3">
              <p className="font-semibold text-sky-300">PM10 — Coarse Dust</p>
              <p className="mt-1 leading-relaxed text-slate-300">
                Road dust, construction debris, and dry soil particles. Irritates eyes, throat, and upper airways during windy or dusty commutes.
              </p>
            </div>
          </div>
        </article>
      </div>

      {/* 2. Pollutant Reference Grid */}
      <article className="bw-glass-card rounded-2xl border border-slate-700/60 p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="font-display text-lg font-bold text-white">
            Six Core Pollutants Tracked in Indian Cities
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Official CPCB averaging standards and everyday exposure steps.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
          {keys.map((key) => {
            const p = POLLUTANT_METADATA[key];
            return (
              <div
                key={key}
                className="rounded-xl border border-slate-700/60 bg-slate-950/65 p-4 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-sm font-bold text-emerald-300">
                    {p.symbol} · {p.name}
                  </span>
                  <span className="font-mono text-[11px] text-cyan-300">
                    {p.unit}
                  </span>
                </div>
                <p className="text-[11px] font-mono text-slate-400">{p.whoPeriod}</p>
                <p className="text-xs leading-relaxed text-slate-300">
                  <strong className="text-slate-100">Sources:</strong> {p.primarySource}
                </p>
                <p className="text-xs leading-relaxed text-slate-300">
                  <strong className="text-slate-100">Effect:</strong> {p.healthEffect}
                </p>
                <p className="text-xs leading-relaxed text-emerald-200/90 border-t border-slate-800 pt-2">
                  <strong className="text-emerald-300">Step:</strong> {p.mitigationTip}
                </p>
              </div>
            );
          })}
        </div>
      </article>

      {/* 3. Urban Causes & Weather Effects */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <article className="bw-glass-card rounded-2xl border border-slate-700/60 p-5 sm:p-6 lg:col-span-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-white">
            What Causes Urban Air Pollution?
          </h2>
          <div className="space-y-3">
            {URBAN_CAUSES.map((item) => (
              <div
                key={item.title}
                className="rounded-xl border border-slate-700/50 bg-slate-950/65 p-3.5"
              >
                <h3 className="text-sm font-semibold text-cyan-300">{item.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">{item.detail}</p>
              </div>
            ))}
          </div>
        </article>

        <article className="bw-glass-card rounded-2xl border border-slate-700/60 p-5 sm:p-6 lg:col-span-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-white">
            How Weather Shapes Hourly Air Quality
          </h2>
          <div className="space-y-3">
            {WEATHER_FACTORS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-3 rounded-xl border border-slate-700/50 bg-slate-950/65 p-3.5"
                >
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-sky-400/25 bg-sky-500/10 text-sky-300">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-white">{item.title}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-300">{item.impact}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </article>
      </div>

      {/* 4. All Six CPCB AQI Categories */}
      <article className="bw-glass-card rounded-2xl border border-slate-700/60 p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-emerald-400" aria-hidden="true" />
          <h2 className="font-display text-lg font-bold text-white">
            The Six Indian CPCB AQI Categories (0–500)
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {ORDERED_AQI_TIERS.map((tier) => (
            <div
              key={tier.key}
              className={`rounded-xl border ${tier.borderClass} ${tier.surfaceClass} p-4 space-y-2`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`font-display text-sm font-bold ${tier.textClass}`}>
                  {tier.label}
                </span>
                <span className="font-mono text-xs font-bold tabular-nums text-white">
                  {tier.range}
                </span>
              </div>
              <p className="text-xs leading-relaxed text-slate-200">{tier.description}</p>
              <p className="text-[11px] leading-relaxed text-slate-300 border-t border-white/10 pt-2">
                <strong className="text-white">Daily guidance:</strong> {tier.everydayExample}
              </p>
            </div>
          ))}
        </div>
      </article>
    </section>
  );
}
