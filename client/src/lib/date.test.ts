import { describe, it, expect, vi, afterEach } from 'vitest';
import { formatTodayYMD, getTodayDayNumber } from './date';

afterEach(() => vi.useRealTimers());

describe('formatTodayYMD', () => {
  it('formats today as YYYY-MM-DD, respecting the timezone', () => {
    // 15:30 UTC on 2026-06-27 → still the 27th in UTC, but already the 28th in Sydney (+10).
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-27T15:30:00Z'));

    expect(formatTodayYMD('UTC')).toBe('2026-06-27');
    expect(formatTodayYMD('Australia/Sydney')).toBe('2026-06-28');
  });
});

describe('getTodayDayNumber', () => {
  it('returns null when there is no start date', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-10T12:00:00Z'));
    expect(getTodayDayNumber(null, 'UTC')).toBeNull();
  });

  it('returns 1 on the start date', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-03T12:00:00Z'));
    expect(getTodayDayNumber('2026-06-03', 'UTC')).toBe(1);
  });

  it('returns N for N-1 days after the start', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-10T12:00:00Z')); // 7 days after Jun 3
    expect(getTodayDayNumber('2026-06-03', 'UTC')).toBe(8);
  });

  it('returns null when today is before the start', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-01T12:00:00Z'));
    expect(getTodayDayNumber('2026-06-03', 'UTC')).toBeNull();
  });

  it('respects the timezone at the day boundary', () => {
    // 15:30 UTC on Jun 3 = Jun 4 in Sydney (+10). Start Jun 3 UTC.
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-03T15:30:00Z'));
    expect(getTodayDayNumber('2026-06-03', 'UTC')).toBe(1);
    expect(getTodayDayNumber('2026-06-03', 'Australia/Sydney')).toBe(2);
  });
});
