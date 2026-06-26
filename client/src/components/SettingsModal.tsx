import { useEffect, useRef, useState } from 'react';
import { useTimezone } from '../contexts/TimezoneContext';

// supportedValuesOf is available in modern browsers but missing from older TS lib types
const ALL_TIMEZONES: string[] =
  typeof (Intl as unknown as Record<string, unknown>).supportedValuesOf === 'function'
    ? ((Intl as unknown as { supportedValuesOf: (key: string) => string[] }).supportedValuesOf('timeZone'))
    : [];

export function SettingsModal({ onClose }: { onClose: () => void }) {
  const { timezone, setTimezone, detecting } = useTimezone();
  const [selected, setSelected] = useState(timezone);
  const [search, setSearch] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);

  const filtered = search
    ? ALL_TIMEZONES.filter((tz: string) => tz.toLowerCase().includes(search.toLowerCase()))
    : ALL_TIMEZONES;

  useEffect(() => {
    searchRef.current?.focus();
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  function handleSave() {
    setTimezone(selected);
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/25 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white/75 backdrop-blur-2xl backdrop-saturate-[1.8] rounded-card shadow-glass-lg border border-white/50 w-[420px] p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-5">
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
            size={9}
            className="w-full text-[13px] bg-white/50 border border-white/50 rounded-btn px-2 py-1 focus:outline-none focus:ring-2 focus:ring-apple-blue"
          >
            {filtered.map((tz: string) => (
              <option key={tz} value={tz}>{tz.replace(/_/g, ' ')}</option>
            ))}
          </select>
        </div>

        <div className="flex justify-end gap-2 mt-5">
          <button
            onClick={onClose}
            className="px-4 py-2 text-[13px] text-apple-text-secondary hover:text-apple-text-primary transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="px-4 py-2 text-[13px] bg-apple-blue text-white rounded-btn hover:bg-apple-blue-hover shadow-glass-btn transition-colors"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}
