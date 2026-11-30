import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { secondsUntilNextUtcDay, untilUtcMidnight } from './untilUtcMidnight';

fc.configureGlobal({ numRuns: 500, seed: 20261130 });

const DAY_MS = 86_400_000;

/** The promise: a page names the new day by 00:15 UTC */
const LATEST_NEW_DAY_SECONDS = 15 * 60;

/** Any moment between 2000 and 2100, to the millisecond */
const moment = fc.integer({
  max: Date.UTC(2100, 0, 1),
  min: Date.UTC(2000, 0, 1),
});

const nextMidnight = (ms: number) => Math.floor(ms / DAY_MS) * DAY_MS + DAY_MS;

describe('secondsUntilNextUtcDay', () => {
  it('is in (0, 86400] and reaches the next midnight to the second', () => {
    fc.assert(
      fc.property(moment, (ms) => {
        const seconds = secondsUntilNextUtcDay(new Date(ms));
        expect(seconds).toBeGreaterThan(0);
        expect(seconds).toBeLessThanOrEqual(86_400);
        // Whole seconds: the moment's second plus `seconds` is the midnight
        expect(Math.floor(ms / 1000) + seconds).toBe(nextMidnight(ms) / 1000);
      }),
    );
  });

  it('is a full day exactly at midnight', () => {
    fc.assert(
      fc.property(moment, (ms) => {
        const midnight = Math.floor(ms / DAY_MS) * DAY_MS;
        expect(secondsUntilNextUtcDay(new Date(midnight))).toBe(86_400);
      }),
    );
  });
});

describe('untilUtcMidnight', () => {
  it('a page reusing the day entry as late as it can still names the new day by 00:15 (home-27)', () => {
    fc.assert(
      fc.property(moment, (made) => {
        const { revalidate } = untilUtcMidnight(new Date(made));
        // A regeneration as late as the entry's last fresh second keeps the
        // entry's whole revalidate as the page's life
        const pageEnds = made + 2 * revalidate * 1000;
        // Next's lives are whole seconds counted from the start of the
        // moment's second, so a page made mid-second outlives 00:15 by that
        // fraction; made on a whole second, it ends by 00:15 exactly
        expect(pageEnds - nextMidnight(made)).toBeLessThan(
          (LATEST_NEW_DAY_SECONDS + 1) * 1000,
        );
      }),
    );
  });

  it('a page with steady visits regenerates at most 8 times in any 24 hours, wherever they start (home-27)', () => {
    // Over a day from any start, so it also bounds the run to midnight and
    // the one past it (at most 7 to midnight)
    fc.assert(
      fc.property(moment, (start) => {
        let at = start;
        let regenerations = 0;
        while (at < start + DAY_MS) {
          regenerations++;
          at += untilUtcMidnight(new Date(at)).revalidate * 1000;
        }
        expect(regenerations).toBeLessThanOrEqual(8);
      }),
    );
  });

  it('stays in the static shell (5 minutes or more) and is served stale, never expired, past revalidate (home-27)', () => {
    fc.assert(
      fc.property(moment, (made) => {
        const { expire, revalidate, stale } = untilUtcMidnight(new Date(made));
        expect(revalidate).toBeGreaterThan(0);
        expect(stale).toBeGreaterThanOrEqual(300);
        // Independent: in the last 15 minutes of a day revalidate outlives
        // the 5-minute stale floor
        expect(expire).toBeGreaterThan(stale);
        expect(expire).toBeGreaterThan(revalidate);
      }),
    );
  });
});
