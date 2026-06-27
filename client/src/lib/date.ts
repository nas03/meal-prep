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
