import { describe, expect, it } from 'vitest';

import {
  DATE_ORDER,
  dateFormats,
  dayMonth,
  formatLongMonthYear,
  formatMonthYear,
  utcParts,
} from './date';

describe('formatMonthYear', () => {
  it('writes the short month and the year, in UTC', () => {
    expect(formatMonthYear('2025-03-01')).toBe('Mar 2025');
    expect(formatMonthYear('2024-03-31T23:30:00.000Z')).toBe('Mar 2024');
    expect(formatMonthYear(Date.UTC(2026, 10, 12))).toBe('Nov 2026');
  });

  it('writes September as Sep', () => {
    expect(formatMonthYear('2024-09-03')).toBe('Sep 2024');
  });
});

describe('formatLongMonthYear', () => {
  it('writes the month in full, for a name a screen reader speaks', () => {
    expect(formatLongMonthYear('2026-04-02')).toBe('April 2026');
    expect(formatLongMonthYear('2024-09-30T23:30:00.000Z')).toBe(
      'September 2024',
    );
  });
});

describe('the order, both ways (DATE_ORDER picks one for the app)', () => {
  const day = { day: 8, month: 10, year: 2025 };
  const us = dateFormats('us');
  const uk = dateFormats('uk');

  it('writes a day and a day with its year', () => {
    expect(us.dayMonth(day)).toBe('Nov 8');
    expect(us.dayMonthYear(day)).toBe('Nov 8, 2025');
    expect(uk.dayMonth(day)).toBe('8 Nov');
    expect(uk.dayMonthYear(day)).toBe('8 Nov 2025');
  });

  it('writes the weekday forms', () => {
    expect(us.weekdayDayMonth(day, 6)).toBe('Sat Nov 8');
    expect(uk.weekdayDayMonth(day, 6)).toBe('Sat 8 Nov');
    expect(us.longWeekdayMonthDay(day, 6)).toBe('Saturday November 8');
    expect(uk.longWeekdayMonthDay(day, 6)).toBe('Saturday 8 November');
  });

  it('writes ranges, year suffixes and patterns', () => {
    const from = { day: 10, month: 10 };
    expect(us.dayRangeText(from, { day: 16, month: 10 })).toBe('Nov 10 – 16');
    expect(us.dayRangeText({ day: 29, month: 11 }, { day: 4, month: 0 })).toBe(
      'Dec 29 – Jan 4',
    );
    expect(uk.dayRangeText(from, { day: 16, month: 10 })).toBe('10 – 16 Nov');
    expect(uk.dayRangeText({ day: 29, month: 11 }, { day: 4, month: 0 })).toBe(
      '29 Dec – 4 Jan',
    );
    expect(us.yearSuffix(2025)).toBe(', 2025');
    expect(uk.yearSuffix(2025)).toBe(' 2025');
    expect([us.weekdayPattern, uk.weekdayPattern]).toEqual([
      'EEE MMM d',
      'EEE d MMM',
    ]);
  });

  it('the app uses the one DATE_ORDER names', () => {
    expect(dayMonth(day)).toBe(dateFormats(DATE_ORDER).dayMonth(day));
    expect(utcParts(new Date(Date.UTC(2026, 0, 1, 23)))).toEqual({
      day: 1,
      month: 0,
      year: 2026,
    });
  });
});
