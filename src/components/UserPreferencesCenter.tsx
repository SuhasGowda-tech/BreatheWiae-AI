import React, { useState } from 'react';
import {
  Bell,
  Check,
  Globe,
  MapPin,
  RefreshCw,
  Save,
  Settings,
  ShieldCheck,
  Thermometer,
  Trash2,
  X,
} from 'lucide-react';
import { UrbanLocationDemo } from '../types/airQuality';
import { DEMO_LOCATIONS } from '../data/demoAirQualityData';

export interface UserPreferences {
  cityId: string;
  language: 'en' | 'hi' | 'kn' | 'ta' | 'mr';
  aqiFormat: 'cpcb' | 'epa';
  tempUnit: 'c' | 'f';
  defaultCommute: 'two_wheeler' | 'metro_bus' | 'auto_cab' | 'walking';
  notificationsEnabled: boolean;
  criticalAlertsOnly: boolean;
}

const DEFAULT_PREFERENCES: UserPreferences = {
  cityId: 'delhi',
  language: 'en',
  aqiFormat: 'cpcb',
  tempUnit: 'c',
  defaultCommute: 'metro_bus',
  notificationsEnabled: true,
  criticalAlertsOnly: false,
};

const STORAGE_KEY = 'breathewise_user_preferences_v1';

export function loadUserPreferences(): UserPreferences {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_PREFERENCES,
      ...parsed,
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function saveUserPreferences(prefs: UserPreferences): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch (err) {
    console.error('Failed to save preferences:', err);
  }
}

interface UserPreferencesCenterProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (prefs: UserPreferences) => void;
  currentCityId: string;
}

export function UserPreferencesCenter({
  isOpen,
  onClose,
  onSave,
  currentCityId,
}: UserPreferencesCenterProps) {
  const [prefs, setPrefs] = useState<UserPreferences>(loadUserPreferences);
  const [savedToast, setSavedToast] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  if (!isOpen) return null;

  const handleSave = () => {
    saveUserPreferences(prefs);
    onSave(prefs);
    setSavedToast(true);
    setTimeout(() => {
      setSavedToast(false);
      onClose();
    }, 900);
  };

  const handleReset = () => {
    setPrefs(DEFAULT_PREFERENCES);
    saveUserPreferences(DEFAULT_PREFERENCES);
    onSave(DEFAULT_PREFERENCES);
    setConfirmReset(false);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 900);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="relative w-full max-w-2xl rounded-2xl border border-slate-800 bg-[#0b1320] p-6 sm:p-8 text-white shadow-2xl my-8">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-6">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <Settings className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-white">My Preferences</h3>
              <p className="text-xs text-slate-400">Personalize your BreatheWise AI experience</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer"
            aria-label="Close preferences"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {savedToast && (
          <div className="mb-6 flex items-center gap-2 rounded-xl bg-emerald-500/15 border border-emerald-500/39 px-4 py-3 text-sm text-emerald-300">
            <Check className="h-4 w-4 shrink-0" />
            <span>Preferences saved successfully!</span>
          </div>
        )}

        <div className="space-y-6 max-h-[60vh] overflow-y-auto pr-2">
          {/* Preferred City */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
              Preferred Starting City
            </label>
            <select
              value={prefs.cityId}
              onChange={(e) => setPrefs({ ...prefs, cityId: e.target.value })}
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white focus:border-emerald-400 focus:outline-none"
            >
              {DEMO_LOCATIONS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.city} ({c.state}) — Base AQI {c.baseAqi}
                </option>
              ))}
            </select>
          </div>

          {/* Language & Formatting Grid */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Preferred Language
              </label>
              <select
                value={prefs.language}
                onChange={(e) => setPrefs({ ...prefs, language: e.target.value as any })}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white focus:border-emerald-400 focus:outline-none"
              >
                <option value="en">English (Default)</option>
                <option value="hi">Hindi (हिन्दी)</option>
                <option value="kn">Kannada (ಕನ್ನಡ)</option>
                <option value="ta">Tamil (தமிழ்)</option>
                <option value="mr">Marathi (मराठी)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                AQI Index Standard
              </label>
              <select
                value={prefs.aqiFormat}
                onChange={(e) => setPrefs({ ...prefs, aqiFormat: e.target.value as any })}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white focus:border-emerald-400 focus:outline-none"
              >
                <option value="cpcb">CPCB National AQI (India 0–500)</option>
                <option value="epa">US EPA AQI Scale (Reference)</option>
              </select>
            </div>
          </div>

          {/* Units & Commute Grid */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Temperature Unit
              </label>
              <select
                value={prefs.tempUnit}
                onChange={(e) => setPrefs({ ...prefs, tempUnit: e.target.value as any })}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white focus:border-emerald-400 focus:outline-none"
              >
                <option value="c">Celsius (°C)</option>
                <option value="f">Fahrenheit (°F)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Default Commute Mode
              </label>
              <select
                value={prefs.defaultCommute}
                onChange={(e) => setPrefs({ ...prefs, defaultCommute: e.target.value as any })}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white focus:border-emerald-400 focus:outline-none"
              >
                <option value="metro_bus">Metro / AC Bus (Recommended)</option>
                <option value="two_wheeler">Two-Wheeler (Open Exposure)</option>
                <option value="auto_cab">Auto / Cab (Enclosed)</option>
                <option value="walking">Walking / Cycling</option>
              </select>
            </div>
          </div>

          {/* Notifications Toggle */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-semibold text-white">Smart AQI Alerts</div>
                <div className="text-xs text-slate-400">Receive local notifications when AQI thresholds cross</div>
              </div>
              <input
                type="checkbox"
                checked={prefs.notificationsEnabled}
                onChange={(e) => setPrefs({ ...prefs, notificationsEnabled: e.target.checked })}
                className="h-4 w-4 rounded border-slate-700 bg-slate-900 text-emerald-500 focus:ring-emerald-400 cursor-pointer"
              />
            </div>

            {prefs.notificationsEnabled && (
              <div className="flex items-center justify-between pt-2 border-t border-slate-800">
                <div className="text-xs text-slate-300">Critical Alerts Only (AQI &gt; 300)</div>
                <input
                  type="checkbox"
                  checked={prefs.criticalAlertsOnly}
                  onChange={(e) => setPrefs({ ...prefs, criticalAlertsOnly: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-700 bg-slate-900 text-emerald-500 focus:ring-emerald-400 cursor-pointer"
                />
              </div>
            )}
          </div>

          {/* Privacy Note */}
          <div className="flex items-start gap-2.5 rounded-xl bg-slate-900/80 border border-slate-800 p-4 text-xs text-slate-400">
            <ShieldCheck className="h-4 w-4 text-cyan-400 shrink-0 mt-0.5" />
            <span>
              Preferences are saved securely in your browser's local storage (`localStorage`). No sensitive personal information or server accounts are required.
            </span>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="mt-8 flex items-center justify-between pt-4 border-t border-slate-800">
          {confirmReset ? (
            <div className="flex items-center gap-2">
              <span className="text-xs text-amber-300">Reset defaults?</span>
              <button
                type="button"
                onClick={handleReset}
                className="rounded-lg bg-rose-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-600 transition-colors cursor-pointer"
              >
                Yes, Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-700 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-rose-400 transition-colors cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Reset Defaults</span>
            </button>
          )}

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-medium text-slate-300 hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-5 py-2.5 text-xs font-bold text-slate-950 hover:opacity-95 shadow-md shadow-emerald-500/20 cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Save Preferences</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
