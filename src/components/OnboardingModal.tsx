import React, { useState } from 'react';
import {
  ArrowRight,
  Bell,
  CheckCircle2,
  Compass,
  MapPin,
  MessageSquareText,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import { DEMO_LOCATIONS } from '../data/demoAirQualityData';
import { loadUserPreferences, saveUserPreferences, UserPreferences } from './UserPreferencesCenter';

interface OnboardingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onComplete: () => void;
  onCitySelected?: (cityId: string) => void;
}

export function OnboardingModal({ isOpen, onClose, onComplete, onCitySelected }: OnboardingModalProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [prefs, setPrefs] = useState<UserPreferences>(loadUserPreferences);
  const [dailyActivity, setDailyActivity] = useState<string>('college');
  const [outdoorPref, setOutdoorPref] = useState<string>('morning_preferred');

  if (!isOpen) return null;

  const handleFinish = () => {
    saveUserPreferences(prefs);
    localStorage.setItem('breathewise_onboarded_v1', 'true');
    if (onCitySelected) {
      onCitySelected(prefs.cityId);
    }
    onComplete();
  };

  const handleSkip = () => {
    localStorage.setItem('breathewise_onboarded_v1', 'true');
    onComplete();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="relative w-full max-w-xl rounded-2xl border border-slate-800 bg-[#0b1320] p-6 sm:p-8 text-white shadow-2xl my-8">
        {/* Header / Skip */}
        <div className="absolute top-4 right-4 flex items-center gap-3">
          <button
            type="button"
            onClick={handleSkip}
            className="text-xs text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            Skip Onboarding
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer"
            aria-label="Close onboarding"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Progress dots */}
        <div className="flex items-center gap-1.5 mb-6">
          <div className={`h-1.5 flex-1 rounded-full ${step >= 1 ? 'bg-emerald-400' : 'bg-slate-800'}`} />
          <div className={`h-1.5 flex-1 rounded-full ${step >= 2 ? 'bg-cyan-400' : 'bg-slate-800'}`} />
          <div className={`h-1.5 flex-1 rounded-full ${step >= 3 ? 'bg-teal-400' : 'bg-slate-800'}`} />
        </div>

        {step === 1 && (
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                <MapPin className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-white">Welcome to BreatheWise AI</h3>
                <p className="text-xs text-slate-400">Step 1: Choose your location and primary use case</p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Preferred City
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

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Main Daily Activity
              </label>
              <select
                value={dailyActivity}
                onChange={(e) => setDailyActivity(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white focus:border-emerald-400 focus:outline-none"
              >
                <option value="college">College / University Student Commute</option>
                <option value="office">Office Worker / Professional Commute</option>
                <option value="outdoor_work">Outdoor Field Work / Delivery</option>
                <option value="general">General Daily Use & Fitness</option>
              </select>
            </div>

            <div className="flex justify-end pt-4 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-6 py-3 text-sm font-bold text-slate-950 hover:opacity-95 cursor-pointer"
              >
                <span>Next: Commute & Preferences</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
                <Compass className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-white">Commute & Activity Settings</h3>
                <p className="text-xs text-slate-400">Step 2: Tailor your daily planning parameters</p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Preferred Commute Mode
              </label>
              <select
                value={prefs.defaultCommute}
                onChange={(e) => setPrefs({ ...prefs, defaultCommute: e.target.value as any })}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
              >
                <option value="metro_bus">Metro / AC Bus (Recommended Filtration)</option>
                <option value="two_wheeler">Two-Wheeler / Bike (Open Exposure)</option>
                <option value="auto_cab">Auto / Cab (Enclosed)</option>
                <option value="walking">Walking / Cycling</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Outdoor Activity Habit
              </label>
              <select
                value={outdoorPref}
                onChange={(e) => setOutdoorPref(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
              >
                <option value="morning_preferred">Prefer early morning outdoor exercise</option>
                <option value="evening_preferred">Prefer evening outdoor workouts</option>
                <option value="indoor_gym">Prefer indoor gym / home alternatives</option>
              </select>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="text-sm text-slate-400 hover:text-white cursor-pointer"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-6 py-3 text-sm font-bold text-slate-950 hover:opacity-95 cursor-pointer"
              >
                <span>Next: Alerts & Language</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-teal-500/15 border border-teal-500/30 flex items-center justify-center text-teal-400">
                <Bell className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-white">Alerts & Language</h3>
                <p className="text-xs text-slate-400">Step 3: Finalize your notification preferences</p>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  Preferred Language
                </label>
                <select
                  value={prefs.language}
                  onChange={(e) => setPrefs({ ...prefs, language: e.target.value as any })}
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white focus:border-teal-400 focus:outline-none"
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
                  AQI Standard
                </label>
                <select
                  value={prefs.aqiFormat}
                  onChange={(e) => setPrefs({ ...prefs, aqiFormat: e.target.value as any })}
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white focus:border-teal-400 focus:outline-none"
                >
                  <option value="cpcb">CPCB National AQI (0–500)</option>
                  <option value="epa">US EPA AQI Scale</option>
                </select>
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-white">Enable Smart AQI Threshold Alerts</span>
                <input
                  type="checkbox"
                  checked={prefs.notificationsEnabled}
                  onChange={(e) => setPrefs({ ...prefs, notificationsEnabled: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-700 bg-slate-900 text-teal-500 cursor-pointer"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="text-sm text-slate-400 hover:text-white cursor-pointer"
              >
                Back
              </button>
              <button
                type="button"
                onClick={handleFinish}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-7 py-3.5 text-sm font-bold text-slate-950 hover:opacity-95 shadow-lg shadow-emerald-500/25 cursor-pointer"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Complete Onboarding & Explore Dashboard</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
