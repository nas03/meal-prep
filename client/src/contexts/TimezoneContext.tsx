import { createContext, useContext, useEffect, useState } from 'react';

const STORAGE_KEY = 'meal-prep-timezone';

interface TimezoneContextValue {
  timezone: string;
  setTimezone: (tz: string) => void;
  detecting: boolean;
}

const TimezoneContext = createContext<TimezoneContextValue>({
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  setTimezone: () => {},
  detecting: false,
});

export function TimezoneProvider({ children }: { children: React.ReactNode }) {
  const browserTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const saved = localStorage.getItem(STORAGE_KEY);

  const [timezone, setTimezoneState] = useState<string>(saved ?? browserTz);
  const [detecting, setDetecting] = useState(!saved);

  useEffect(() => {
    if (saved) return;
    fetch('https://ipapi.co/json/')
      .then((r) => r.json())
      .then((data: { timezone?: string }) => {
        if (data.timezone) setTimezoneState(data.timezone);
      })
      .catch(() => {})
      .finally(() => setDetecting(false));
  }, []);

  function setTimezone(tz: string) {
    localStorage.setItem(STORAGE_KEY, tz);
    setTimezoneState(tz);
  }

  return (
    <TimezoneContext.Provider value={{ timezone, setTimezone, detecting }}>
      {children}
    </TimezoneContext.Provider>
  );
}

export function useTimezone() {
  return useContext(TimezoneContext);
}
