import { NavLink } from 'react-router-dom';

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

const AppLogoIcon = () => (
  <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
    <rect width="28" height="28" rx="8" fill="#0071e3" />
    <path d="M8 14c0-3.3 2.7-6 6-6s6 2.7 6 6" stroke="white" strokeWidth="2" strokeLinecap="round" />
    <circle cx="14" cy="17" r="3" fill="white" />
  </svg>
);

const navItems = [
  { to: '/', icon: <CalendarIcon />, label: 'Meal Plan' },
  { to: '/pantry', icon: <BasketIcon />, label: 'Pantry' },
  { to: '/recipes', icon: <BookIcon />, label: 'Recipes' },
];

export function Sidebar() {
  return (
    <nav className="fixed left-0 top-0 h-full w-14 bg-white border-r border-apple-border flex flex-col items-center py-4 gap-2 z-10">
      <div className="mb-4">
        <AppLogoIcon />
      </div>
      {navItems.map(({ to, icon, label }) => (
        <NavLink
          key={to}
          to={to}
          end={to === '/'}
          title={label}
          className={({ isActive }) =>
            `w-10 h-10 flex items-center justify-center rounded-lg transition-colors ${
              isActive
                ? 'bg-apple-blue text-white'
                : 'text-apple-text-secondary hover:bg-apple-bg hover:text-apple-text-primary'
            }`
          }
        >
          {icon}
        </NavLink>
      ))}
    </nav>
  );
}
