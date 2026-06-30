/**
 * Today's date as YYYY-MM-DD in the given IANA timezone. Used for date-keyed
 * localStorage (e.g. the daily habit checklist) so the "day" the user sees
 * matches the timezone they've selected in Settings, not the browser's local TZ.
 */
export function formatTodayYMD(timezone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

/**
 * The 1-based day number of "today" within a plan that starts on `startDate`,
 * computed in the given IANA timezone, or null if there is no start date or
 * today falls before it. Used to highlight today in the Week board and to pick
 * the day the Today home shows.
 */
export function getTodayDayNumber(startDate: string | null, timezone: string): number | null {
  if (!startDate) return null;

  const locale = 'en-CA'; // yields YYYY-MM-DD
  const fmt = (d: Date) =>
    new Intl.DateTimeFormat(locale, {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(d);

  const todayMs = new Date(fmt(new Date())).getTime();
  const startMs = new Date(fmt(new Date(startDate))).getTime();

  if (todayMs < startMs) return null;
  return Math.floor((todayMs - startMs) / (1000 * 60 * 60 * 24)) + 1;
}
