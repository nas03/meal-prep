import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import QRCode from 'qrcode';
import { useTimezone } from '../contexts/TimezoneContext';
import { api, Profile, LanInfo } from '../api/client';

// supportedValuesOf is available in modern browsers but missing from older TS lib types
const ALL_TIMEZONES: string[] =
  typeof (Intl as unknown as Record<string, unknown>).supportedValuesOf === 'function'
    ? (Intl as unknown as { supportedValuesOf: (key: string) => string[] }).supportedValuesOf('timeZone')
    : [];

type Tab = 'timezone' | 'diet' | 'data' | 'phone';

export function SettingsModal({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const { timezone, setTimezone, detecting } = useTimezone();
  const [tab, setTab] = useState<Tab>('timezone');
  const [selected, setSelected] = useState(timezone);
  const [search, setSearch] = useState('');

  // Backup / restore
  const [importReplace, setImportReplace] = useState(false);
  const [dataBusy, setDataBusy] = useState(false);
  const [dataMsg, setDataMsg] = useState('');

  // Phone access (LAN + QR)
  const [lan, setLan] = useState<LanInfo | null>(null);
  const [qr, setQr] = useState('');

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
    api.profile
      .get()
      .then((p) => {
        setCalories(p.dailyCalories?.toString() ?? '');
        setProtein(p.dailyProtein?.toString() ?? '');
        setFiber(p.dailyFiber?.toString() ?? '');
        setCarbs(p.dailyCarbs?.toString() ?? '');
        setPreferences(p.preferences ?? '');
        setAllergies(p.allergies ?? '');
      })
      .catch(() => {
        /* server may be down */
      });
  }, []);

  const num = (s: string): number | null => (s.trim() === '' ? null : parseFloat(s));

  // Fetch LAN info + build the QR code when the Phone tab is opened.
  useEffect(() => {
    if (tab !== 'phone') return;
    api.system
      .lan()
      .then(async (info) => {
        setLan(info);
        if (info.lan && info.ips[0] && info.token) {
          const url = `http://${info.ips[0]}:${info.port}/?token=${encodeURIComponent(info.token)}`;
          try {
            setQr(await QRCode.toDataURL(url, { width: 256, margin: 1 }));
          } catch {
            setQr('');
          }
        } else {
          setQr('');
        }
      })
      .catch(() => setLan(null));
  }, [tab]);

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

  async function handleExport() {
    setDataBusy(true);
    setDataMsg('');
    try {
      const snapshot = await api.data.exportSnapshot();
      const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `meal-prep-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setDataMsg('Backup downloaded.');
    } catch {
      setDataMsg('Export failed — is the server running?');
    } finally {
      setDataBusy(false);
    }
  }

  async function handleImportFile(file: File) {
    if (importReplace && !confirm('Replace will ERASE all current data and restore from this file. Continue?')) return;
    setDataBusy(true);
    setDataMsg('');
    try {
      const snapshot = JSON.parse(await file.text());
      const r = await api.data.importSnapshot(snapshot, importReplace);
      setDataMsg(
        `Imported ${r.recipes} recipe(s), ${r.pantry} pantry item(s), ${r.plansCreated} plan(s)${
          r.replaced ? ' — existing data was replaced' : ''
        }.`
      );
    } catch (e) {
      setDataMsg('Import failed: ' + (e instanceof Error ? e.message : 'invalid file'));
    } finally {
      setDataBusy(false);
    }
  }

  const macroInput = (label: string, value: string, set: (v: string) => void, unit: string) => (
    <div>
      <label className="text-[11px] font-bold uppercase tracking-[.06em] text-muted mb-1 block">{label}</label>
      <div className="relative">
        <input
          type="number"
          min="0"
          step="any"
          value={value}
          onChange={(e) => set(e.target.value)}
          className="w-full text-[13.5px] bg-surface border border-hairlineControl rounded-control pl-3 pr-9 py-2 focus:outline-none focus:ring-2 focus:ring-herb"
          placeholder="—"
        />
        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-faint pointer-events-none">{unit}</span>
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-ink/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-surfaceWarmLight rounded-card shadow-modal border border-hairlineControl w-[440px] p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-display text-[22px] font-medium text-ink">Settings</h3>
          <button
            onClick={onClose}
            className="w-7 h-7 grid place-items-center rounded-full bg-hairlineRow hover:bg-hairlineControl transition-colors text-muted"
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1 bg-surfaceWarm rounded-control p-0.5 mb-4 border border-hairlineControl">
          {(['timezone', 'diet', 'data', 'phone'] as Tab[]).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`flex-1 px-3 py-1.5 text-[12px] font-medium rounded-control transition-colors ${
                tab === t ? 'bg-surface shadow-card text-ink' : 'text-muted hover:text-ink'
              }`}
            >
              {t === 'timezone' ? 'Timezone' : t === 'diet' ? 'Dietary' : t === 'data' ? 'Data' : 'Phone'}
            </button>
          ))}
        </div>

        {tab === 'timezone' ? (
          <div className="space-y-3">
            <label className="text-[11px] font-bold uppercase tracking-[.06em] text-muted block">
              Timezone {detecting && <span className="font-normal normal-case">(detecting…)</span>}
            </label>
            <p className="text-[12px] text-muted -mt-1">
              Current: <span className="text-ink font-medium">{selected}</span>
            </p>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search timezones…"
              className="w-full text-[13.5px] bg-surface border border-hairlineControl rounded-control px-3 py-2 focus:outline-none focus:ring-2 focus:ring-herb placeholder:text-faint"
            />
            <select
              value={selected}
              onChange={(e) => setSelected(e.target.value)}
              size={8}
              className="w-full text-[13.5px] bg-surface border border-hairlineControl rounded-control px-2 py-1 focus:outline-none focus:ring-2 focus:ring-herb"
            >
              {filtered.map((tz: string) => (
                <option key={tz} value={tz}>
                  {tz.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </div>
        ) : tab === 'diet' ? (
          <div className="space-y-3">
            <p className="text-[12px] text-muted">
              Daily targets and preferences. Used by Claude when generating a plan, and to score the Week averages and Today's plate.
            </p>
            <div className="grid grid-cols-2 gap-3">
              {macroInput('Calories', calories, setCalories, 'kcal')}
              {macroInput('Protein', protein, setProtein, 'g')}
              {macroInput('Fiber', fiber, setFiber, 'g')}
              {macroInput('Carbs', carbs, setCarbs, 'g')}
            </div>
            <div>
              <label className="text-[11px] font-bold uppercase tracking-[.06em] text-muted mb-1 block">Preferences</label>
              <input
                value={preferences}
                onChange={(e) => setPreferences(e.target.value)}
                className="w-full text-[13.5px] bg-surface border border-hairlineControl rounded-control px-3 py-2 focus:outline-none focus:ring-2 focus:ring-herb"
                placeholder="e.g. high protein, budget-friendly, no pork"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold uppercase tracking-[.06em] text-muted mb-1 block">Allergies / avoid</label>
              <input
                value={allergies}
                onChange={(e) => setAllergies(e.target.value)}
                className="w-full text-[13.5px] bg-surface border border-hairlineControl rounded-control px-3 py-2 focus:outline-none focus:ring-2 focus:ring-herb"
                placeholder="e.g. peanuts, shellfish"
              />
            </div>
          </div>
        ) : tab === 'data' ? (
          <div className="space-y-4">
            <p className="text-[12px] text-muted">
              Back up everything (recipes, pantry, plans, profile) to a JSON file, or restore from one.
            </p>
            <button
              onClick={handleExport}
              disabled={dataBusy}
              className="w-full px-4 py-2 text-[13px] bg-herb text-white rounded-control shadow-btn hover:bg-herb-ink disabled:opacity-50"
            >
              {dataBusy ? 'Working…' : '⬇ Export backup'}
            </button>
            <label className="flex items-center gap-2 text-[12px] text-muted cursor-pointer">
              <input
                type="checkbox"
                checked={importReplace}
                onChange={(e) => setImportReplace(e.target.checked)}
                className="w-4 h-4 accent-herb"
              />
              Replace mode (erase current data before restoring)
            </label>
            <label className="block">
              <span className="block text-[11px] font-bold uppercase tracking-[.06em] text-muted mb-1">Restore from file</span>
              <input
                type="file"
                accept="application/json,.json"
                disabled={dataBusy}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleImportFile(f);
                }}
                className="block w-full text-[12px] text-muted file:mr-3 file:px-3 file:py-1.5 file:rounded-control file:border-0 file:bg-surfaceWarm file:text-ink"
              />
            </label>
            {dataMsg && <p className="text-[12px] text-muted">{dataMsg}</p>}
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-[12px] text-muted">Open Meal Prep on your phone, over your home Wi-Fi.</p>
            {!lan ? (
              <p className="text-[12px] text-muted">Checking…</p>
            ) : !lan.lan ? (
              <div className="text-[12px] text-muted space-y-2">
                <p>LAN access is currently off (the app is localhost-only). Start it with LAN enabled:</p>
                <code className="block bg-surfaceWarm rounded-control px-3 py-2 text-[11px]">MEAL_PREP_LAN=1 npm run dev</code>
                <p className="text-[11px]">
                  …or <code>MEAL_PREP_LAN=1 meal-prep</code>, then reopen this tab.
                </p>
              </div>
            ) : !qr ? (
              <p className="text-[12px] text-muted">No LAN IP found — make sure this machine is on Wi-Fi.</p>
            ) : (
              <div className="flex flex-col items-center gap-2">
                <img src={qr} alt="QR code to open Meal Prep on your phone" className="w-48 h-48 rounded-control bg-surface p-2 shadow-card" />
                <p className="text-[11px] text-muted text-center break-all">
                  {lan.ips[0]}:{lan.port}
                </p>
                <p className="text-[11px] text-muted text-center">Scan with your phone camera, then “Add to Home Screen”.</p>
              </div>
            )}
          </div>
        )}

        <div className="flex items-center gap-2 mt-5">
          <button
            onClick={() => {
              onClose();
              navigate('/pantry');
            }}
            className="text-[12.5px] text-herb hover:text-herb-ink"
          >
            Open Pantry →
          </button>
          <div className="ml-auto flex items-center gap-2">
            <button onClick={onClose} className="px-4 py-2 text-[13px] text-muted hover:text-ink transition-colors">
              Cancel
            </button>
            {tab !== 'data' && tab !== 'phone' && (
              <button
                onClick={handleSave}
                disabled={savingDiet}
                className="px-4 py-2 text-[13px] bg-herb text-white rounded-control shadow-btn hover:bg-herb-ink transition-colors disabled:opacity-50"
              >
                {savingDiet ? 'Saving…' : 'Save'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
