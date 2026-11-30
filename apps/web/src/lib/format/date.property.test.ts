import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { airDay, formatAirWeekdayDate } from './airDate';
import {
  DATE_ORDER,
  type DateOrder,
  dateFormats,
  formatWeekdayDate,
  utcParts,
  weekdayDayMonth,
} from './date';
import { formatDay } from './datePattern';

const RUNS = { numRuns: 300, seed: 20261130 } as const;

const pad = (value: number, width = 2) => String(value).padStart(width, '0');

const isLeap = (year: number) =>
  (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;

const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/** A `YYYY-MM-DD` that may not exist (30 February, 31 April) */
const calendarCandidate = fc.record({
  day: fc.integer({ max: 31, min: 1 }),
  month: fc.integer({ max: 12, min: 1 }),
  year: fc.integer({ max: 2100, min: 1900 }),
});

const realDay = calendarCandidate
  .filter(
    ({ day, month, year }) =>
      day <= (month === 2 && isLeap(year) ? 29 : DAYS_IN_MONTH[month - 1]!),
  )
  .map(({ day, month, year }) => `${year}-${pad(month)}-${pad(day)}`);

describe('airDay', () => {
  it('is null exactly for a day the calendar doesn’t have', () => {
    fc.assert(
      fc.property(calendarCandidate, ({ day, month, year }) => {
        const exists =
          day <= (month === 2 && isLeap(year) ? 29 : DAYS_IN_MONTH[month - 1]!);
        const parts = airDay(`${year}-${pad(month)}-${pad(day)}`);
        expect(parts).toEqual(exists ? { day, month: month - 1, year } : null);
      }),
      RUNS,
    );
  });
});

describe('formatDay', () => {
  it('writes a day back as itself', () => {
    fc.assert(
      fc.property(realDay, (day) => {
        expect(formatDay(day, 'yyyy-MM-dd')).toBe(day);
      }),
      RUNS,
    );
  });

  it('writes the same words from a pattern as the writers do, in either order', () => {
    fc.assert(
      fc.property(
        realDay,
        fc.constantFrom<DateOrder>('us', 'uk'),
        (day, order) => {
          const formats = dateFormats(order);
          const date = new Date(`${day}T00:00:00Z`);
          const parts = utcParts(date);
          const weekday = date.getUTCDay();
          expect(formatDay(day, formats.dayMonthPattern)).toBe(
            formats.dayMonth(parts),
          );
          expect(formatDay(day, formats.dayMonthYearPattern)).toBe(
            formats.dayMonthYear(parts),
          );
          expect(formatDay(day, formats.weekdayPattern)).toBe(
            formats.weekdayDayMonth(parts, weekday),
          );
        },
      ),
      RUNS,
    );
  });
});

describe('formatAirWeekdayDate', () => {
  it('names an air day as every weekday date does, in the app’s order', () => {
    fc.assert(
      fc.property(realDay, (day) => {
        const parts = airDay(day);
        const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
        const words = formatAirWeekdayDate(day);
        expect(words).toBe(formatWeekdayDate(day, { timeZone: 'UTC' }));
        expect(words).toBe(parts && weekdayDayMonth(parts, weekday));
        expect(words).toBe(
          formatDay(day, dateFormats(DATE_ORDER).weekdayPattern),
        );
      }),
      RUNS,
    );
  });
});
