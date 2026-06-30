import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { SettingsModal } from './SettingsModal';
import {
  SunIcon,
  CalendarIcon,
  BasketIcon,
  PantryIcon,
  BookIcon,
  ChartIcon,
  GearIcon,
  LeafLogo,
} from './icons';

const NAV = [
  { to: '/', label: 'Today', icon: SunIcon, end: true },
  { to: '/week', label: 'Week', icon: CalendarIcon, end: false },
  { to: '/shop', label: 'Shop', icon: BasketIcon, end: false },
  { to: '/pantry', label: 'Pantry', icon: PantryIcon, end: false },
  { to: '/recipes', label: 'Recipes', icon: BookIcon, end: false },
  { to: '/insights', label: 'Insights', icon: ChartIcon, end: false },
];

function Avatar() {
  return (
    <div className="h-9 w-9 rounded-full bg-herb-soft text-herb grid place-items-center text-[13px] font-semibold border border-hairlineControl">
      AS
    </div>
  );
}

export function Sidebar() {
  const [showSettings, setShowSettings] = useState(false);

  return (
    <>
      {/* Desktop rail (>=760px) */}
      <nav className="hidden nav:flex fixed left-0 top-0 h-full w-[92px] bg-surfaceWarm border-r border-hairline flex-col items-center py-5 gap-1 z-30">
        <div className="mb-5">
          <LeafLogo size={40} />
        </div>
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `w-[60px] h-[58px] flex flex-col items-center justify-center gap-1 rounded-control transition-colors duration-150 ${
                isActive ? 'bg-herb-soft text-herb' : 'text-muted hover:text-ink'
              }`
            }
          >
            <Icon size={22} />
            <span className="text-[10.5px] font-semibold tracking-tight">{label}</span>
          </NavLink>
        ))}
        <div className="mt-auto flex flex-col items-center gap-3">
          <button
            onClick={() => setShowSettings(true)}
            title="Settings"
            className="w-10 h-10 grid place-items-center rounded-control text-muted hover:text-ink hover:bg-herb-soft transition-colors"
          >
            <GearIcon />
          </button>
          <Avatar />
        </div>
      </nav>

      {/* Mobile top bar (<760px) */}
      <header className="nav:hidden sticky top-0 z-30 flex items-center gap-2 bg-surfaceWarm/95 backdrop-blur px-4 h-14 border-b border-hairline">
        <LeafLogo size={30} />
        <span className="font-display text-[20px] font-semibold text-herb">Mise</span>
        <div className="ml-auto">
          <Avatar />
        </div>
      </header>

      {/* Mobile bottom tab bar (<760px) */}
      <nav className="nav:hidden fixed bottom-0 inset-x-0 z-30 grid grid-cols-6 bg-surfaceWarm border-t border-hairline">
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-semibold ${
                isActive ? 'text-herb' : 'text-faint'
              }`
            }
          >
            <Icon size={20} />
            {label}
          </NavLink>
        ))}
      </nav>

      {showSettings && <SettingsModal onClose={() => setShowSettings(false)} />}
    </>
  );
}
