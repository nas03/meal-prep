import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { SettingsModal } from './SettingsModal';

const CalendarIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
    <line x1="16" y1="2" x2="16" y2="6" />
    <line x1="8" y1="2" x2="8" y2="6" />
    <line x1="3" y1="10" x2="21" y2="10" />
  </svg>
);

const BasketIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z" />
    <line x1="3" y1="6" x2="21" y2="6" />
    <path d="M16 10a4 4 0 01-8 0" />
  </svg>
);

const BookIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 19.5A2.5 2.5 0 016.5 17H20" />
    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z" />
  </svg>
);

const GearIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83 0 2 2 0 010-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 010-2.83 2 2 0 012.83 0l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 0 2 2 0 010 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" />
  </svg>
);

const AppLogoIcon = () => (
  <svg width="30" height="30" viewBox="0 0 30 30" fill="none">
    <rect width="30" height="30" rx="9" fill="url(#logo-grad)" />
    <defs>
      <linearGradient id="logo-grad" x1="0" y1="0" x2="30" y2="30" gradientUnits="userSpaceOnUse">
        <stop stopColor="#0071e3" />
        <stop offset="1" stopColor="#0040a0" />
      </linearGradient>
    </defs>
    <rect x="1" y="1" width="28" height="28" rx="8" fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="1" />
    <path d="M8 15c0-3.9 3.1-7 7-7s7 3.1 7 7" stroke="white" strokeWidth="2" strokeLinecap="round" />
    <circle cx="15" cy="18.5" r="3.5" fill="white" />
  </svg>
);

const ChartIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="18" y1="20" x2="18" y2="10" /><line x1="12" y1="20" x2="12" y2="4" /><line x1="6" y1="20" x2="6" y2="14" />
  </svg>
);

const navItems = [
  { to: '/', icon: <CalendarIcon />, label: 'Meal Plan' },
  { to: '/pantry', icon: <BasketIcon />, label: 'Pantry' },
  { to: '/recipes', icon: <BookIcon />, label: 'Recipes' },
  { to: '/insights', icon: <ChartIcon />, label: 'Insights' },
];

export function Sidebar() {
  const [showSettings, setShowSettings] = useState(false);

  return (
    <>
      <nav className="fixed left-0 top-0 h-full w-14 bg-white/60 backdrop-blur-2xl backdrop-saturate-[1.75] border-r border-white/40 shadow-[inset_-1px_0_0_rgba(255,255,255,0.4),1px_0_20px_rgba(0,0,0,0.04)] flex flex-col items-center py-4 gap-1.5 z-20">
        {/* Logo */}
        <div className="mb-4 mt-1">
          <AppLogoIcon />
        </div>

        {/* Nav links */}
        {navItems.map(({ to, icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            title={label}
            className={({ isActive }) =>
              `w-10 h-10 flex items-center justify-center rounded-xl transition-all duration-150 ${
                isActive
                  ? 'bg-apple-blue text-white shadow-[0_4px_12px_rgba(0,113,227,0.4),inset_0_1px_0_rgba(255,255,255,0.2)]'
                  : 'text-apple-text-secondary hover:bg-white/60 hover:text-apple-text-primary hover:shadow-glass-btn'
              }`
            }
          >
            {icon}
          </NavLink>
        ))}

        {/* Settings at bottom */}
        <div className="mt-auto">
          <button
            onClick={() => setShowSettings(true)}
            title="Settings"
            className="w-10 h-10 flex items-center justify-center rounded-xl text-apple-text-secondary hover:bg-white/60 hover:text-apple-text-primary hover:shadow-glass-btn transition-all duration-150"
          >
            <GearIcon />
          </button>
        </div>
      </nav>

      {showSettings && <SettingsModal onClose={() => setShowSettings(false)} />}
    </>
  );
}
