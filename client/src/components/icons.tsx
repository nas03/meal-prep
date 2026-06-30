type IconProps = { className?: string; size?: number };

const base = (size: number, className?: string) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  className,
});

export const SunIcon = ({ className, size = 22 }: IconProps) => (
  <svg {...base(size, className)}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </svg>
);

export const CalendarIcon = ({ className, size = 22 }: IconProps) => (
  <svg {...base(size, className)}>
    <rect x="3" y="4" width="18" height="18" rx="2" />
    <line x1="16" y1="2" x2="16" y2="6" />
    <line x1="8" y1="2" x2="8" y2="6" />
    <line x1="3" y1="10" x2="21" y2="10" />
  </svg>
);

export const BasketIcon = ({ className, size = 22 }: IconProps) => (
  <svg {...base(size, className)}>
    <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z" />
    <line x1="3" y1="6" x2="21" y2="6" />
    <path d="M16 10a4 4 0 01-8 0" />
  </svg>
);

export const PantryIcon = ({ className, size = 22 }: IconProps) => (
  <svg {...base(size, className)}>
    <rect x="3" y="3" width="18" height="18" rx="2" />
    <line x1="3" y1="9" x2="21" y2="9" />
    <line x1="3" y1="15" x2="21" y2="15" />
  </svg>
);

export const BookIcon = ({ className, size = 22 }: IconProps) => (
  <svg {...base(size, className)}>
    <path d="M4 19.5A2.5 2.5 0 016.5 17H20" />
    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z" />
  </svg>
);

export const ChartIcon = ({ className, size = 22 }: IconProps) => (
  <svg {...base(size, className)}>
    <line x1="18" y1="20" x2="18" y2="10" />
    <line x1="12" y1="20" x2="12" y2="4" />
    <line x1="6" y1="20" x2="6" y2="14" />
  </svg>
);

export const HistoryIcon = ({ className, size = 14 }: IconProps) => (
  <svg {...base(size, className)}>
    <polyline points="1 4 1 10 7 10" />
    <path d="M3.51 15a9 9 0 102.13-9.36L1 10" />
  </svg>
);

export const GearIcon = ({ className, size = 20 }: IconProps) => (
  <svg {...base(size, className)}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 11-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 11-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 110-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 114 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 112.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 110 4h-.09a1.65 1.65 0 00-1.51 1z" />
  </svg>
);

export const CookIcon = ({ className, size = 18 }: IconProps) => (
  <svg {...base(size, className)}>
    <path d="M11 2a3 3 0 00-3 3 3 3 0 00-3 3 3 3 0 00-1 5.8V20a1 1 0 001 1h12a1 1 0 001-1v-6.2A3 3 0 0017 8a3 3 0 00-3-3 3 3 0 00-3-3z" />
  </svg>
);

export const StarIcon = ({ className, size = 18, filled = false }: IconProps & { filled?: boolean }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill={filled ? '#E0A52E' : 'none'}
    stroke={filled ? '#E0A52E' : '#B6AE9C'}
    strokeWidth={1.5}
    className={className}
  >
    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
  </svg>
);

export const CheckIcon = ({ className, size = 12 }: IconProps) => (
  <svg {...base(size, className)} strokeWidth={3}>
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

export const GripIcon = ({ className, size = 12 }: IconProps) => (
  <svg {...base(size, className)}>
    <circle cx="9" cy="6" r="1" />
    <circle cx="9" cy="12" r="1" />
    <circle cx="9" cy="18" r="1" />
    <circle cx="15" cy="6" r="1" />
    <circle cx="15" cy="12" r="1" />
    <circle cx="15" cy="18" r="1" />
  </svg>
);

export const ChevronLeftIcon = ({ className, size = 16 }: IconProps) => (
  <svg {...base(size, className)}>
    <polyline points="15 18 9 12 15 6" />
  </svg>
);
export const ChevronRightIcon = ({ className, size = 16 }: IconProps) => (
  <svg {...base(size, className)}>
    <polyline points="9 18 15 12 9 6" />
  </svg>
);

export const PencilIcon = ({ className, size = 14 }: IconProps) => (
  <svg {...base(size, className)}>
    <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
    <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
  </svg>
);
export const TrashIcon = ({ className, size = 14 }: IconProps) => (
  <svg {...base(size, className)}>
    <polyline points="3 6 5 6 21 6" />
    <path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6" />
    <path d="M10 11v6M14 11v6" />
  </svg>
);
export const PrinterIcon = ({ className, size = 16 }: IconProps) => (
  <svg {...base(size, className)}>
    <polyline points="6 9 6 2 18 2 18 9" />
    <path d="M6 18H4a2 2 0 01-2-2v-5a2 2 0 012-2h16a2 2 0 012 2v5a2 2 0 01-2 2h-2" />
    <rect x="6" y="14" width="12" height="8" />
  </svg>
);
export const PlusIcon = ({ className, size = 16 }: IconProps) => (
  <svg {...base(size, className)}>
    <line x1="12" y1="5" x2="12" y2="19" />
    <line x1="5" y1="12" x2="19" y2="12" />
  </svg>
);
export const MinusIcon = ({ className, size = 16 }: IconProps) => (
  <svg {...base(size, className)}>
    <line x1="5" y1="12" x2="19" y2="12" />
  </svg>
);

/** Green rounded-square leaf/steam logo mark. */
export const LeafLogo = ({ size = 40 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" fill="none">
    <rect width="40" height="40" rx="13" fill="#2E6B4A" />
    <path d="M13 27c0-7 5-12 14-12 0 9-5 13-11 13-2 0-3-1-3-1z" fill="#9FE0AE" />
    <path d="M14 26c3-4 7-6 11-7" stroke="#27432F" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);
