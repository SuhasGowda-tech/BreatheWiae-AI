import React, { useState } from 'react';
import {
  Activity,
  ArrowRight,
  Bell,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  FileText,
  MapPin,
  MessageSquareText,
  ShieldAlert,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { WorkspaceTab } from './SimulatorTopBar';
import { UrbanLocationDemo } from '../types/airQuality';
import { DEMO_LOCATIONS } from '../data/demoAirQualityData';

interface LandingPageProps {
  onExploreDashboard: () => void;
  onStartOnboarding: () => void;
  onOpenPreferences: () => void;
  onSelectTab: (tab: WorkspaceTab) => void;
  onSelectCity: (city: UrbanLocationDemo) => void;
}

const FAQS = [
  {
    q: 'Where does the air quality data come from?',
    a: 'BreatheWise AI integrates verified Copernicus CAMS atmospheric model feeds (CC BY 4.0) combined with official Central Pollution Control Board (CPCB) NAQI breakpoint specifications. When offline or in demo mode, it automatically falls back to labeled simulated demonstration datasets.',
  },
  {
    q: 'Do I need to create an account or sign in?',
    a: 'No account or registration is required. BreatheWise AI respects your privacy — all user preferences and daily schedules are stored securely in your browser local storage.',
  },
  {
    q: 'How does the "Remix My Day" AI planner work?',
    a: 'You enter your daily schedule (such as college commute, office hours, or sports). BreatheWise AI evaluates hourly AQI patterns and suggests practical time shifts, indoor alternatives, and exposure trade-offs without disrupting fixed commitments.',
  },
  {
    q: 'Can I compare multiple cities side by side?',
    a: 'Yes! The Multi-City Comparison module allows you to select and compare up to 4 Indian cities simultaneously across live data, historical averages, and Recharts visualizations.',
  },
];

export function LandingPage({
  onExploreDashboard,
  onStartOnboarding,
  onOpenPreferences,
  onSelectTab,
  onSelectCity,
}: LandingPageProps) {
  const sampleCities = DEMO_LOCATIONS.slice(0, 6);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const scrollToHowItWorks = () => {
    const el = document.getElementById('how-it-works-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="min-h-screen bg-[#070b12] text-[#f1f5f9]">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-800/80 px-4 pt-16 pb-20 sm:px-6 lg:px-8">
        {/* Glow Effects */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[350px] bg-emerald-500/10 blur-[140px] pointer-events-none rounded-full" />
        <div className="absolute top-1/3 right-1/4 w-[400px] h-[300px] bg-cyan-500/10 blur-[120px] pointer-events-none rounded-full" />

        <div className="mx-auto max-w-5xl text-center relative z-10">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-semibold mb-6 shadow-sm">
            <Sparkles className="h-3.5 w-3.5 animate-pulse" />
            <span>Urban Air Quality Intelligence Platform</span>
          </div>

          <h1 className="font-display text-4xl sm:text-6xl lg:text-7xl font-bold tracking-tight text-white mb-6 leading-[1.1]">
            Understand Your Air. <br />
            <span className="bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-400 bg-clip-text text-transparent">
              Plan Your Day, Not Just Your AQI.
            </span>
          </h1>

          <p className="mx-auto max-w-2xl text-base sm:text-lg text-slate-300 mb-10 leading-relaxed">
            BreatheWise AI is an intelligent air-quality and daily activity planning platform that helps you explore pollution patterns, compare daily choices, and make informed decisions.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              onClick={onExploreDashboard}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-7 py-4 text-sm font-bold text-slate-950 transition-opacity hover:opacity-95 shadow-lg shadow-emerald-500/25 cursor-pointer"
            >
              <span>Explore Air Quality</span>
              <ArrowRight className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={scrollToHowItWorks}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-7 py-4 text-sm font-medium text-white hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <span>How It Works</span>
            </button>

            <button
              type="button"
              onClick={onStartOnboarding}
              className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-6 py-4 text-sm font-medium text-emerald-300 hover:bg-emerald-500/20 transition-colors cursor-pointer"
            >
              <span>Quick Onboarding Tour</span>
            </button>
          </div>

          {/* Problem Statement Card */}
          <div className="mt-16 rounded-2xl border border-slate-800 bg-slate-900/60 p-6 sm:p-8 text-left max-w-3xl mx-auto backdrop-blur-md">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-cyan-400 mb-2">
              The Problem We Solve
            </h2>
            <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
              Traditional air quality apps simply flash a terrifying AQI number without offering actionable solutions. When pollution spikes, citizens are left guessing when to commute, whether outdoor exercise is safe, or how to schedule daily errands. BreatheWise AI bridges this gap with time-aware planning, interactive trade-offs, and verified data.
            </p>
          </div>
        </div>
      </section>

      {/* Featured Cities Bar */}
      <section className="border-b border-slate-800/80 bg-[#090f19] py-8 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Quick Select Featured Indian Cities
            </h3>
            <button
              type="button"
              onClick={() => onSelectTab('map')}
              className="text-xs text-cyan-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <span>View India Map Explorer</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {sampleCities.map((city) => (
              <button
                key={city.id}
                type="button"
                onClick={() => {
                  onSelectCity(city);
                  onExploreDashboard();
                }}
                className="group rounded-xl border border-slate-800 bg-slate-900/60 p-3 text-left hover:border-cyan-500/50 transition-all cursor-pointer"
              >
                <div className="text-sm font-semibold text-white group-hover:text-cyan-300 transition-colors">
                  {city.city}
                </div>
                <div className="text-xs text-slate-400 mt-0.5">{city.state}</div>
                <div className="mt-2 flex items-center justify-between text-xs font-mono">
                  <span className="text-emerald-400 font-bold">AQI {city.baseAqi}</span>
                  <span className="text-slate-500">{city.dominantPollutant}</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Feature Highlights Grid */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-cyan-400 mb-3">
            Core Intelligence Suite
          </h2>
          <h3 className="text-3xl sm:text-4xl font-bold text-white mb-4">
            Designed for Smarter Daily Decisions
          </h3>
          <p className="text-slate-300 text-sm sm:text-base">
            Explore our comprehensive modules built specifically for Indian urban air quality dynamics.
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          <div
            onClick={() => {
              onSelectTab('overview');
              onExploreDashboard();
            }}
            className="group rounded-2xl border border-slate-800 bg-slate-900/50 p-6 hover:border-emerald-500/40 transition-all cursor-pointer"
          >
            <div className="h-10 w-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 mb-4">
              <Activity className="h-5 w-5" />
            </div>
            <h4 className="text-lg font-bold text-white mb-2 group-hover:text-emerald-300 transition-colors">
              AQI Monitoring & Intelligence
            </h4>
            <p className="text-slate-400 text-sm leading-relaxed">
              Real-time pollutant breakdown, CPCB NAQI category bands, meteorological snapshots, and health guidance.
            </p>
          </div>

          <div
            onClick={() => {
              onSelectTab('trends');
              onExploreDashboard();
            }}
            className="group rounded-2xl border border-slate-800 bg-slate-900/50 p-6 hover:border-amber-500/40 transition-all cursor-pointer"
          >
            <div className="h-10 w-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 mb-4">
              <TrendingUp className="h-5 w-5" />
            </div>
            <h4 className="text-lg font-bold text-white mb-2 group-hover:text-amber-300 transition-colors">
              Pollution Trends & Forecasting
            </h4>
            <p className="text-slate-400 text-sm leading-relaxed">
              Statistical baseline forecasting (6h/12h/24h) with empirical uncertainty bands and weather dispersion factors.
            </p>
          </div>

          <div
            onClick={() => {
              onSelectTab('planner');
              onExploreDashboard();
            }}
            className="group rounded-2xl border border-slate-800 bg-slate-900/50 p-6 hover:border-teal-500/40 transition-all cursor-pointer"
          >
            <div className="h-10 w-10 rounded-xl bg-teal-500/10 border border-teal-500/30 flex items-center justify-center text-teal-400 mb-4">
              <Sparkles className="h-5 w-5" />
            </div>
            <h4 className="text-lg font-bold text-white mb-2 group-hover:text-teal-300 transition-colors">
              AI Daily Planner ("Remix My Day")
            </h4>
            <p className="text-slate-400 text-sm leading-relaxed">
              Evaluate daily schedules against hourly pollution patterns and receive practical time-shift recommendations.
            </p>
          </div>

          <div
            onClick={() => {
              onSelectTab('compare');
              onExploreDashboard();
            }}
            className="group rounded-2xl border border-slate-800 bg-slate-900/50 p-6 hover:border-cyan-500/40 transition-all cursor-pointer"
          >
            <div className="h-10 w-10 rounded-xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400 mb-4">
              <Compass className="h-5 w-5" />
            </div>
            <h4 className="text-lg font-bold text-white mb-2 group-hover:text-cyan-300 transition-colors">
              City Comparison Engine
            </h4>
            <p className="text-slate-400 text-sm leading-relaxed">
              Compare 2 to 4 Indian cities side-by-side with interactive Recharts charts and Gemini AI comparative insights.
            </p>
          </div>

          <div
            onClick={() => {
              onSelectTab('simulator');
              onExploreDashboard();
            }}
            className="group rounded-2xl border border-slate-800 bg-slate-900/50 p-6 hover:border-indigo-500/40 transition-all cursor-pointer"
          >
            <div className="h-10 w-10 rounded-xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400 mb-4">
              <MessageSquareText className="h-5 w-5" />
            </div>
            <h4 className="text-lg font-bold text-white mb-2 group-hover:text-indigo-300 transition-colors">
              Scenario Simulator & Trade-offs
            </h4>
            <p className="text-slate-400 text-sm leading-relaxed">
              Evaluate commuting choices (leaving later, transit mode, mask use) with clear relative exposure trade-offs.
            </p>
          </div>

          <div
            onClick={() => {
              onSelectTab('alerts');
              onExploreDashboard();
            }}
            className="group rounded-2xl border border-slate-800 bg-slate-900/50 p-6 hover:border-rose-500/40 transition-all cursor-pointer"
          >
            <div className="h-10 w-10 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400 mb-4">
              <Bell className="h-5 w-5" />
            </div>
            <h4 className="text-lg font-bold text-white mb-2 group-hover:text-rose-300 transition-colors">
              Smart Alerts & Reports
            </h4>
            <p className="text-slate-400 text-sm leading-relaxed">
              Configure custom threshold notifications and export professional multi-page A4 PDF analytical reports.
            </p>
          </div>
        </div>
      </section>

      {/* How It Works Section (3 Simple Steps) */}
      <section id="how-it-works-section" className="border-y border-slate-800/80 bg-[#090f19] py-20 px-4 sm:px-6 lg:px-8 scroll-mt-16">
        <div className="mx-auto max-w-5xl">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-emerald-400 mb-3">
              Simple 3-Step Process
            </h2>
            <h3 className="text-3xl font-bold text-white mb-4">How BreatheWise AI Works</h3>
            <p className="text-slate-300 text-sm sm:text-base">
              Get started in seconds and take control of your daily exposure.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 text-center">
              <div className="h-12 w-12 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-bold text-lg flex items-center justify-center mx-auto mb-4">
                1
              </div>
              <h4 className="text-lg font-bold text-white mb-2">Select Your Location</h4>
              <p className="text-slate-400 text-sm leading-relaxed">
                Choose from 12 major Indian cities or drop a pin on the real India Google Map to inspect local air quality.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 text-center">
              <div className="h-12 w-12 rounded-full bg-cyan-500/20 border border-cyan-400/40 text-cyan-300 font-bold text-lg flex items-center justify-center mx-auto mb-4">
                2
              </div>
              <h4 className="text-lg font-bold text-white mb-2">Plan & Compare</h4>
              <p className="text-slate-400 text-sm leading-relaxed">
                Input your daily schedule into "Remix My Day" or simulate commute trade-offs to find safer activity time slots.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 text-center">
              <div className="h-12 w-12 rounded-full bg-teal-500/20 border border-teal-400/40 text-teal-300 font-bold text-lg flex items-center justify-center mx-auto mb-4">
                3
              </div>
              <h4 className="text-lg font-bold text-white mb-2">Breathe Smarter</h4>
              <p className="text-slate-400 text-sm leading-relaxed">
                Follow AI recommendations, monitor 24-hour trends, set custom threshold alerts, and export PDF reports.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Data Transparency Section */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto text-center">
        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 text-xs font-semibold mb-4">
          <ShieldAlert className="h-3.5 w-3.5" />
          <span>Scientific Transparency & Data Provenance</span>
        </div>

        <h2 className="text-2xl sm:text-3xl font-bold text-white mb-4">
          Verified, Estimated & Simulated Data Sourcing
        </h2>

        <p className="text-slate-300 text-sm sm:text-base leading-relaxed mb-8">
          BreatheWise AI clearly labels data provenance across all views. We never fabricate real-time sensor measurements or present simulated demo data as live observations.
        </p>

        <div className="grid sm:grid-cols-3 gap-4 text-left">
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
            <div className="font-semibold text-white mb-1">Live Verified Feed</div>
            <p className="text-xs text-slate-400 leading-normal">
              Atmospheric model outputs from Copernicus CAMS (CC BY 4.0) with official CPCB NAQI breakpoint sub-indices.
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
            <div className="font-semibold text-white mb-1">Simulated Demo Mode</div>
            <p className="text-xs text-slate-400 leading-normal">
              Structured fallback patterns illustrating typical urban diurnal cycles when offline or testing.
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
            <div className="font-semibold text-white mb-1">AI Explanations</div>
            <p className="text-xs text-slate-400 leading-normal">
              Generated via Gemini with strict grounding in active context and deterministic confidence ratings.
            </p>
          </div>
        </div>
      </section>

      {/* Frequently Asked Questions (FAQ) */}
      <section className="border-t border-slate-800/80 bg-[#090f19] py-20 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-4xl">
          <div className="text-center mb-12">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-teal-400 mb-2">FAQ</h2>
            <h3 className="text-3xl font-bold text-white">Frequently Asked Questions</h3>
          </div>

          <div className="space-y-4">
            {FAQS.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-800 bg-slate-900/60 overflow-hidden transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full flex items-center justify-between p-5 text-left font-semibold text-white hover:text-cyan-300 transition-colors cursor-pointer"
                  >
                    <span>{faq.q}</span>
                    {isOpen ? <ChevronUp className="h-5 w-5 text-cyan-400" /> : <ChevronDown className="h-5 w-5 text-slate-400" />}
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-5 text-slate-300 text-sm leading-relaxed border-t border-slate-800/60 pt-3">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-800 py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
        <div>
          © {new Date().getFullYear()} BreatheWise AI. Urban Air Quality Intelligence & Daily Planning Platform.
        </div>
        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={onStartOnboarding}
            className="hover:text-slate-300 transition-colors cursor-pointer"
          >
            Onboarding Tour
          </button>
          <button
            type="button"
            onClick={onOpenPreferences}
            className="hover:text-slate-300 transition-colors cursor-pointer"
          >
            My Preferences
          </button>
          <button
            type="button"
            onClick={onExploreDashboard}
            className="hover:text-slate-300 transition-colors cursor-pointer"
          >
            Explore Air Quality
          </button>
        </div>
      </footer>
    </div>
  );
}
