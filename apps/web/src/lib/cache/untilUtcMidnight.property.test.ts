import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { untilUtcMidnight } from './untilUtcMidnight';

const RUNS = { numRuns: 500, seed: 20261130 } as const;

const DAY_MS = 86_400_000;
/** Any instant from 2020 to 2035, to the millisecond */
const anInstant = fc.integer({
  max: Date.UTC(2035, 0, 1),
  min: Date.UTC(2020, 0, 1),
});
const nextMidnight = (at: number) => (Math.floor(at / DAY_MS) + 1) * DAY_MS;

describe('untilUtcMidnight (properties, home-27)', () => {
  it('a page reusing the day entry as late as it can still names the new day by 00:15', () => {
    fc.assert(
      fc.property(anInstant, (made) => {
        const { revalidate } = untilUtcMidnight(new Date(made));
        // reused at the entry's last fresh second, the page keeps its whole life
        const pageEnds = made + 2 * revalidate * 1000;
        // lives are whole seconds: what is left of the day counts up to one
        expect(pageEnds - nextMidnight(made)).toBeLessThan(15 * 60_000 + 1000);
      }),
      RUNS,
    );
  });

  it('stays in the static shell (5 minutes or more) and expires after it goes stale', () => {
    fc.assert(
      fc.property(anInstant, (made) => {
        const life = untilUtcMidnight(new Date(made));
        expect(life.revalidate).toBeGreaterThan(0);
        expect(life.stale).toBeGreaterThanOrEqual(300);
        expect(life.expire).toBeGreaterThan(life.stale);
      }),
      RUNS,
    );
  });

  it('a page with steady visits regenerates a dozen times a day at most, wherever the day starts', () => {
    fc.assert(
      fc.property(anInstant, (start) => {
        let at = start;
        let regenerations = 0;
        while (at < start + DAY_MS) {
          regenerations++;
          at += untilUtcMidnight(new Date(at)).revalidate * 1000;
        }
        expect(regenerations).toBeLessThanOrEqual(12);
      }),
      { ...RUNS, numRuns: 200 },
    );
  });
});
