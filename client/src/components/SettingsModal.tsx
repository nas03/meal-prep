import { useEffect, useRef, useState } from 'react';
import { useTimezone } from '../contexts/TimezoneContext';
import { api, Profile } from '../api/client';

// supportedValuesOf is available in modern browsers but missing from older TS lib types
const ALL_TIMEZONES: string[] =
  typeof (Intl as unknown as Record<string, unknown>).supportedValuesOf === 'function'
    ? ((Intl as unknown as { supportedValuesOf: (key: string) => string[] }).supportedValuesOf('timeZone'))
    : [];

type Tab = 'timezone' | 'diet';

export function SettingsModal({ onClose }: { onClose: () => void }) {
  const { timezone, setTimezone, detecting } = useTimezone();
  const [tab, setTab] = useState<Tab>('timezone');
  const [selected, setSelected] = useState(timezone);
  const [search, setSearch] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);

  // Dietary profile
  const [calories, setCalories] = useState('');
  const [protein, setProtein] = useState('');
  const [fiber, setFiber] = useState('');
  const [carbs, setCarbs] = useState('');
  const [preferences, setPreferences] = useState('');
  const [allergies, setAllergies] = useState('');
  const [savingDiet, setSavingDiet] = useState(false);

  const filtered = search
    ? ALL_TIMEZONES.filter((tz: string) => tz.toLowerCase().includes(search.toLowerCase()))
    : ALL_TIMEZONES;

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Load the dietary profile once
  useEffect(() => {
    api.profile.get().then((p) => {
      setCalories(p.dailyCalories?.toString() ?? '');
      setProtein(p.dailyProtein?.toString() ?? '');
      setFiber(p.dailyFiber?.toString() ?? '');
      setCarbs(p.dailyCarbs?.toString() ?? '');
      setPreferences(p.preferences ?? '');
      setAllergies(p.allergies ?? '');
    }).catch(() => { /* server may be down */ });
  }, []);

  const num = (s: string): number | null => (s.trim() === '' ? null : parseFloat(s));

  async function handleSave() {
    if (tab === 'timezone') {
      setTimezone(selected);
      onClose();
      return;
    }
    setSavingDiet(true);
    const data: Omit<Profile, 'id'> = {
      dailyCalories: num(calories),
      dailyProtein: num(protein),
      dailyFiber: num(fiber),
      dailyCarbs: num(carbs),
      preferences: preferences.trim() || null,
      allergies: allergies.trim() || null,
    };
    try {
      await api.profile.update(data);
      onClose();
    } catch {
      setSavingDiet(false);
    }
  }

  const macroInput = (label: string, value: string, set: (v: string) => void, unit: string) => (
    <div>
      <label className="text-[11px] font-medium text-apple-text-secondary mb-1 block">{label}</label>
      <div className="relative">
        <input
          type="number" min="0" step="any" value={value}
          onChange={(e) => set(e.target.value)}
          className="w-full text-[13px] bg-white/60 border border-white/60 rounded-btn pl-3 pr-9 py-2 focus:outline-none focus:ring-2 focus:ring-apple-blue"
          placeholder="—"
        />
        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-apple-text-secondary/70 pointer-events-none">{unit}</span>
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/25 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white/75 backdrop-blur-2xl backdrop-saturate-[1.8] rounded-card shadow-glass-lg border border-white/50 w-[420px] p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-[17px] font-semibold text-apple-text-primary tracking-tight">Settings</h3>
          <button
            onClick={onClose}
            className="w-7 h-7 flex items-center justify-center rounded-full bg-black/8 hover:bg-black/12 transition-colors text-apple-text-secondary"
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1 bg-black/6 rounded-lg p-0.5 mb-4">
          {(['timezone', 'diet'] as Tab[]).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`flex-1 px-3 py-1 text-[12px] font-medium rounded-md transition-all ${
                tab === t ? 'bg-white shadow-glass-btn text-apple-text-primary' : 'text-apple-text-secondary hover:text-apple-text-primary'
              }`}
            >
              {t === 'timezone' ? 'Timezone' : 'Dietary Profile'}
            </button>
          ))}
        </div>

        {tab === 'timezone' ? (
          <div className="space-y-3">
            <label className="text-[12px] font-semibold text-apple-text-secondary uppercase tracking-wider block">
              Timezone {detecting && <span className="font-normal normal-case">(detecting…)</span>}
            </label>
            <p className="text-[12px] text-apple-text-secondary -mt-1">
              Current: <span className="text-apple-text-primary font-medium">{selected}</span>
            </p>
            <input
              ref={searchRef}
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search timezones…"
              className="w-full text-[13px] bg-white/60 border border-white/60 rounded-btn px-3 py-2 focus:outline-none focus:ring-2 focus:ring-apple-blue placeholder:text-apple-text-secondary/60"
            />
            <select
              value={selected}
              onChange={(e) => setSelected(e.target.value)}
              size={8}
              className="w-full text-[13px] bg-white/50 border border-white/50 rounded-btn px-2 py-1 focus:outline-none focus:ring-2 focus:ring-apple-blue"
            >
              {filtered.map((tz: string) => (
                <option key={tz} value={tz}>{tz.replace(/_/g, ' ')}</option>
              ))}
            </select>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-[12px] text-apple-text-secondary">
              Daily targets and preferences. Used by Claude when generating a meal plan, and to score the weekly nutrition summary.
            </p>
            <div className="grid grid-cols-2 gap-3">
              {macroInput('Calories', calories, setCalories, 'kcal')}
              {macroInput('Protein', protein, setProtein, 'g')}
              {macroInput('Fiber', fiber, setFiber, 'g')}
              {macroInput('Carbs', carbs, setCarbs, 'g')}
            </div>
            <div>
              <label className="text-[11px] font-medium text-apple-text-secondary mb-1 block">Preferences</label>
              <input
                value={preferences}
                onChange={(e) => setPreferences(e.target.value)}
                className="w-full text-[13px] bg-white/60 border border-white/60 rounded-btn px-3 py-2 focus:outline-none focus:ring-2 focus:ring-apple-blue"
                placeholder="e.g. high protein, budget-friendly, no pork"
              />
            </div>
            <div>
              <label className="text-[11px] font-medium text-apple-text-secondary mb-1 block">Allergies / avoid</label>
              <input
                value={allergies}
                onChange={(e) => setAllergies(e.target.value)}
                className="w-full text-[13px] bg-white/60 border border-white/60 rounded-btn px-3 py-2 focus:outline-none focus:ring-2 focus:ring-apple-blue"
                placeholder="e.g. peanuts, shellfish"
              />
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 mt-5">
          <button
            onClick={onClose}
            className="px-4 py-2 text-[13px] text-apple-text-secondary hover:text-apple-text-primary transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={savingDiet}
            className="px-4 py-2 text-[13px] bg-apple-blue text-white rounded-btn hover:bg-apple-blue-hover shadow-glass-btn transition-colors disabled:opacity-50"
          >
            {savingDiet ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  );
}
