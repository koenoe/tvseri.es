import { describe, expect, it } from 'vitest';

import {
  addMonths,
  calendarMonthOf,
  monthIndexOf,
  toYearMonth,
  yearMonthOf,
  yearOf,
} from './yearMonth';

describe('YYYY-MM months', () => {
  it('reads a time in UTC', () => {
    expect(yearMonthOf(Date.parse('2026-12-31T23:30:00Z'))).toBe('2026-12');
    expect(yearMonthOf(Date.parse('2027-01-01T00:00:00Z'))).toBe('2027-01');
  });

  it('counts months across years', () => {
    expect(addMonths('2025-02', 16)).toBe('2026-06');
    expect(addMonths('2027-01', -1)).toBe('2026-12');
    expect(monthIndexOf('2027-01') - monthIndexOf('2026-12')).toBe(1);
  });

  it('gives the year and the calendar month (1–12) of an index', () => {
    const index = monthIndexOf('2027-09');
    expect(yearOf(index)).toBe(2027);
    expect(calendarMonthOf(index)).toBe(9);
    expect(toYearMonth(index)).toBe('2027-09');
  });
});
