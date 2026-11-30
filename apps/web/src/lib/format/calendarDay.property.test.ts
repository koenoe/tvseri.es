import { addDaysUtc, todayUtc } from '@tvseri.es/utils';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { daysFrom } from './calendarDay';

const RUNS = { numRuns: 300, seed: 20261130 } as const;

describe('daysFrom', () => {
  it('counts the UTC days from today to a day', () => {
    fc.assert(
      fc.property(
        fc.integer({ max: Date.UTC(2040, 0, 1), min: Date.UTC(2000, 0, 1) }),
        fc.integer({ max: 1000, min: -1000 }),
        (now, days) => {
          expect(daysFrom(addDaysUtc(todayUtc(now), days), now)).toBe(days);
        },
      ),
      RUNS,
    );
  });
});
