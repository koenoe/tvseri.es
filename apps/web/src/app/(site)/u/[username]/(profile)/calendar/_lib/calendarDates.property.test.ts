import { addDaysUtc, addMonths, monthIndexOf } from '@tvseri.es/utils';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  monthCells,
  monthOf,
  parseDay,
  shiftMonth,
} from '@/lib/profile/calendarDates';

fc.configureGlobal({ numRuns: 500, seed: 20261130 });

/** Any day from 1990 to 2060, month ends and 29 February included */
const dayArb = fc
  .integer({ max: 70 * 366, min: 0 })
  .map((offset) => addDaysUtc('1990-01-01', offset));

const countArb = fc.integer({ max: 40, min: -40 });

describe('the calendar’s months (calendar-2)', () => {
  it('Previous and Next land in the month that many on, on the same day or that month’s last', () => {
    fc.assert(
      fc.property(dayArb, countArb, (day, count) => {
        const month = addMonths(monthOf(day), count);
        expect(monthIndexOf(month)).toBe(monthIndexOf(monthOf(day)) + count);
        const shifted = shiftMonth(day, count);
        expect(parseDay(shifted)).toBe(shifted);
        expect(monthOf(shifted)).toBe(month);
        const kept = shifted.slice(8) === day.slice(8);
        // a day the month is too short for is its last
        expect(kept || monthOf(addDaysUtc(shifted, 1)) !== month).toBe(true);
        if (!kept) {
          expect(shifted.slice(8) < day.slice(8)).toBe(true);
        }
      }),
    );
  });

  it('a month’s grid is six weeks from a Monday holding every day of the month', () => {
    fc.assert(
      fc.property(dayArb, (day) => {
        const month = monthOf(day);
        const cells = monthCells(month);
        expect(cells).toHaveLength(42);
        expect(new Date(`${cells[0]}T00:00:00Z`).getUTCDay()).toBe(1);
        for (const [index, cell] of cells.entries()) {
          expect(cell).toBe(addDaysUtc(cells[0] as string, index));
        }
        expect(cells).toContain(`${month}-01`);
        expect(cells).toContain(day);
        expect(cells).toContain(addDaysUtc(`${addMonths(month, 1)}-01`, -1));
      }),
    );
  });
});
