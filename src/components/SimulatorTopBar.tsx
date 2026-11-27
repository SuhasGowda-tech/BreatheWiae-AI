import { useState } from 'react';
import { Globe, Menu, MessageSquareText, X } from 'lucide-react';
import {
  LanguageCode,
  SUPPORTED_LANGUAGES,
  getStoredLanguage,
  getTranslation,
  setStoredLanguage,
} from '../utils/translations';

export type WorkspaceTab =
  | 'overview'
  | 'landing'
  | 'compare'
  | 'trends'
  | 'planner'
  | 'simulator'
  | 'reports'
  | 'alerts'
  | 'map'
  | 'understand';

interface SimulatorTopBarProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  onOpenAssistant: () => void;
  onOpenPreferences: () => void;
  onOpenOnboarding: () => void;
  currentLanguage?: LanguageCode;
  onLanguageChange?: (lang: LanguageCode) => void;
}

const TAB_TRANSLATION_KEYS: Record<WorkspaceTab, string> = {
  landing: 'home',
  overview: 'dashboard',
  map: 'indiaMap',
  planner: 'aiPlanner',
  simulator: 'simulator',
  understand: 'understandAir',
  compare: 'cityComparison',
  trends: 'aqiTrends',
  reports: 'reports',
  alerts: 'alerts',
};

const TOP_NAV_ITEMS: { id: WorkspaceTab; defaultLabel: string }[] = [
  { id: 'landing', defaultLabel: 'Home' },
  { id: 'overview', defaultLabel: 'Dashboard' },
  { id: 'map', defaultLabel: 'India Map' },
  { id: 'planner', defaultLabel: 'AI Planner' },
  { id: 'simulator', defaultLabel: 'Simulator' },
  { id: 'understand', defaultLabel: 'Understand Air' },
];

const ALL_MOBILE_NAV_ITEMS: { id: WorkspaceTab; defaultLabel: string }[] = [
  { id: 'landing', defaultLabel: 'Home' },
  { id: 'overview', defaultLabel: 'Dashboard' },
  { id: 'compare', defaultLabel: 'City Comparison' },
  { id: 'trends', defaultLabel: 'AQI Trend Intelligence' },
  { id: 'planner', defaultLabel: 'AI Planner' },
  { id: 'simulator', defaultLabel: 'Simulator' },
  { id: 'reports', defaultLabel: 'Reports & Analytics' },
  { id: 'alerts', defaultLabel: 'Air Quality Alerts' },
  { id: 'map', defaultLabel: 'India Map' },
  { id: 'understand', defaultLabel: 'Understand Air' },
];

export function SimulatorTopBar({
  activeTab,
  onSelectTab,
  onOpenAssistant,
  onOpenPreferences,
  onOpenOnboarding,
  currentLanguage,
  onLanguageChange,
}: SimulatorTopBarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const activeLang = currentLanguage || getStoredLanguage();

  const handleSelect = (tab: WorkspaceTab) => {
    onSelectTab(tab);
    setMobileOpen(false);
  };

  const handleLangChange = (lang: LanguageCode) => {
    setStoredLanguage(lang);
    onLanguageChange?.(lang);
  };

  const getLabel = (id: WorkspaceTab, fallback: string) => {
    const key = TAB_TRANSLATION_KEYS[id];
    return getTranslation(key, activeLang) || fallback;
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/90 bg-[#070b12]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleSelect('overview')}
          className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-sm"
        >
          BreatheWise AI
        </button>

        {/* Zone 2: Navigation links */}
        <nav aria-label="Primary Navigation" className="hidden lg:flex items-center gap-5">
          {TOP_NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            const label = getLabel(item.id, item.defaultLabel);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`relative py-1 text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-sm ${
                  isActive ? 'text-cyan-300' : 'text-slate-400 hover:text-white'
                }`}
              >
                {label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[19px] h-[2px] bg-gradient-to-r from-emerald-400 to-cyan-400"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Actions & Language Selector */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          {/* Compact Language Selector */}
          <div className="relative flex items-center">
            <label htmlFor="topbar-lang-select" className="sr-only">
              Select Language
            </label>
            <div className="relative flex items-center">
              <Globe
                className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-cyan-400"
                aria-hidden="true"
              />
              <select
                id="topbar-lang-select"
                value={activeLang}
                onChange={(e) => handleLangChange(e.target.value as LanguageCode)}
                className="min-h-[36px] appearance-none rounded-xl border border-slate-700 bg-slate-900 pl-7 pr-3 py-1 text-xs font-semibold text-slate-200 transition-colors hover:border-cyan-400/50 focus:border-cyan-400 focus:outline-none cursor-pointer"
                title="Select interface language"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code} className="bg-slate-950 text-white">
                    {l.nativeLabel}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              onOpenPreferences();
              setMobileOpen(false);
            }}
            className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <span>{getTranslation('preferences', activeLang)}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onOpenOnboarding();
              setMobileOpen(false);
            }}
            className="hidden xl:inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <span>{getTranslation('guidedTour', activeLang)}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onOpenAssistant();
              setMobileOpen(false);
            }}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-3.5 sm:px-4 py-2 text-xs font-bold text-slate-950 transition-opacity hover:opacity-95 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
          >
            <MessageSquareText className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden xs:inline">{getTranslation('askAssistant', activeLang)}</span>
            <span className="xs:hidden">Ask AI</span>
          </button>

          <button
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-white lg:hidden hover:bg-slate-800 cursor-pointer"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          aria-label="Mobile Navigation"
          className="border-t border-slate-800 bg-[#090f19] px-4 py-3 lg:hidden"
        >
          <div className="flex flex-col gap-1">
            {ALL_MOBILE_NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              const label = getLabel(item.id, item.defaultLabel);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  className={`flex min-h-[44px] items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-medium cursor-pointer ${
                    isActive
                      ? 'bg-cyan-500/15 text-cyan-200'
                      : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </header>
  );
}
