import { describe, it, expect, vi, afterEach } from 'vitest';
import { formatTodayYMD } from './date';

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
