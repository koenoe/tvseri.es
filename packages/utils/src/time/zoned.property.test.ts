import fc from 'fast-check';
import { afterEach, describe, expect, it } from 'vitest';

import { addDaysUtc, DAY_MS } from './utc';
import {
  dayKeyIn,
  instantIn,
  offsetIn,
  startOfDayIn,
  zonedParts,
} from './zoned';

const RUNS = { numRuns: 300, seed: 20261130 } as const;

/**
 * The zones Stats counts in (`timeZoneForCountry`), plus zones whose clocks
 * change at local midnight (the day starts at 01:00, or 23:00 runs twice)
 * and odd offsets
 */
const ZONES = [
  'UTC',
  'Europe/London',
  'Europe/Lisbon',
  'Europe/Berlin',
  'America/New_York',
  'America/Toronto',
  'America/Mexico_City',
  'America/Argentina/Buenos_Aires',
  'America/Santiago',
  'America/Sao_Paulo',
  'America/Havana',
  'America/Asuncion',
  'Asia/Tehran',
  'Asia/Beirut',
  'Asia/Kolkata',
  'Asia/Tokyo',
  'Africa/Cairo',
  'Asia/Amman',
  'Asia/Gaza',
  'Asia/Hebron',
  'Asia/Damascus',
  'America/Godthab',
  'Atlantic/Azores',
  'Australia/Sydney',
  'Pacific/Auckland',
  'Pacific/Chatham',
] as const;

const offsetAt = (ms: number, zone: string) => {
  const { day, hour, minute, month, second, year } = zonedParts(ms, zone);
  return Date.UTC(year, month - 1, day, hour, minute, second) - ms;
};

/** The day (in the zone) the offset changes between two instants, or null */
const changeBetween = (from: number, to: number, zone: string) => {
  if (offsetAt(from, zone) === offsetAt(to, zone)) {
    return null;
  }
  let [low, high] = [from, to];
  while (high - low > 60_000) {
    const middle = low + Math.floor((high - low) / 2);
    if (offsetAt(middle, zone) === offsetAt(low, zone)) {
      low = middle;
    } else {
      high = middle;
    }
  }
  return dayKeyIn(high, zone);
};

/**
 * A day in one of `zones`: any day from 2000 to 2040, or one around the
 * zone's clock change in the first or second half of a year (where day
 * starts go wrong), so the rare days are not left to chance
 */
const dayIn = (zones: ReadonlyArray<string>) =>
  fc
    .record({
      around: fc.constantFrom('any', 'first-half', 'second-half'),
      nudge: fc.integer({ max: 1, min: -1 }),
      offset: fc.integer({ max: 365, min: 0 }),
      year: fc.integer({ max: 2040, min: 2000 }),
      zone: fc.constantFrom(...zones),
    })
    .map(({ around, nudge, offset, year, zone }) => {
      const any = addDaysUtc(`${year}-01-01`, offset);
      const [from, to] =
        around === 'first-half'
          ? [Date.UTC(year, 0, 1), Date.UTC(year, 6, 1)]
          : [Date.UTC(year, 6, 1), Date.UTC(year + 1, 0, 1)];
      const change = around === 'any' ? null : changeBetween(from, to, zone);
      return { day: change ? addDaysUtc(change, nudge) : any, zone };
    });

const zonedDay = dayIn(ZONES);

describe('startOfDayIn', () => {
  it('is the first instant of the local day, across every clock change', () => {
    fc.assert(
      fc.property(zonedDay, ({ day, zone }) => {
        const start = startOfDayIn(day, zone);
        expect(dayKeyIn(start, zone)).toBe(day);
        expect(dayKeyIn(start - 1, zone)).toBe(addDaysUtc(day, -1));
      }),
      RUNS,
    );
  });

  it('starts a day the clocks skip midnight on at the change (01:00)', () => {
    // Chile's summer time starts at 24:00 on Saturday: 7 September 2025
    // runs from 01:00 (-03), which is 04:00 UTC
    expect(startOfDayIn('2025-09-07', 'America/Santiago')).toBe(
      Date.parse('2025-09-07T04:00:00Z'),
    );
    // Tehran (east of UTC) changed at midnight too, until 2022
    expect(startOfDayIn('2021-03-22', 'Asia/Tehran')).toBe(
      Date.parse('2021-03-21T20:30:00Z'),
    );
  });
});

describe('zonedParts', () => {
  const instant = fc.integer({
    max: Date.UTC(2040, 0, 1),
    min: Date.UTC(2000, 0, 1),
  });

  it('keeps the hour in 0..23 and the weekday in 0..6', () => {
    fc.assert(
      fc.property(instant, fc.constantFrom(...ZONES), (ms, zone) => {
        const { hour, weekday } = zonedParts(ms, zone);
        expect(hour).toBeGreaterThanOrEqual(0);
        expect(hour).toBeLessThanOrEqual(23);
        expect(weekday).toBeGreaterThanOrEqual(0);
        expect(weekday).toBeLessThanOrEqual(6);
      }),
      RUNS,
    );
  });

  it('names the same weekday as the local date does', () => {
    fc.assert(
      fc.property(instant, fc.constantFrom(...ZONES), (ms, zone) => {
        const { day, month, weekday, year } = zonedParts(ms, zone);
        const mondayFirst =
          (new Date(Date.UTC(year, month - 1, day)).getUTCDay() + 6) % 7;
        expect(weekday).toBe(mondayFirst);
      }),
      RUNS,
    );
  });
});

describe('dayKeyIn', () => {
  it('never goes back a day as time goes on', () => {
    fc.assert(
      fc.property(
        fc.integer({ max: Date.UTC(2040, 0, 1), min: Date.UTC(2000, 0, 1) }),
        fc.integer({ max: 2 * DAY_MS, min: 0 }),
        fc.constantFrom(...ZONES),
        (ms, step, zone) => {
          expect(dayKeyIn(ms, zone) <= dayKeyIn(ms + step, zone)).toBe(true);
        },
      ),
      RUNS,
    );
  });
});

/**
 * The runtime's own zone as the oracle: `new Date(y, m, d, h…)` and
 * `getTimezoneOffset()` with `TZ` set to the zone, so a browser in that
 * zone and these pure functions agree to the millisecond. `TZ` is set once
 * per zone, each zone its own runs: a change reloads the zone's rules (about
 * 2 ms, far more on a loaded machine), so one per run spent seconds on the
 * oracle and timed out under parallel checks.
 */
describe('instantIn and offsetIn, against the runtime in the zone', () => {
  const runtimeZone = process.env.TZ;
  afterEach(() => {
    // unset is the runtime's own zone: assigning undefined would name one
    if (runtimeZone === undefined) {
      delete process.env.TZ;
    } else {
      process.env.TZ = runtimeZone;
    }
  });

  it('the oracle follows TZ in this worker', () => {
    const july = Date.UTC(2026, 6, 1);
    process.env.TZ = 'America/Santiago';
    const santiago = new Date(july).getTimezoneOffset();
    process.env.TZ = 'Australia/Lord_Howe';
    expect(new Date(july).getTimezoneOffset()).not.toBe(santiago);
  });

  /** Runs per zone: about 2,000 wall times and 300 instants in all */
  const PER_ZONE = { instant: 12, wall: 80 } as const;
  /** Each zone its own seed, so the zones draw different times between them */
  const seedOf = (zone: string) =>
    RUNS.seed + (ZONES as ReadonlyArray<string>).indexOf(zone);

  const wallIn = (zone: string) =>
    fc.record({
      day: dayIn([zone]),
      // past either end of the day too: callers step days by number
      dayStep: fc.integer({ max: 1, min: -1 }),
      hour: fc.integer({ max: 23, min: 0 }),
      millisecond: fc.integer({ max: 999, min: 0 }),
      minute: fc.integer({ max: 59, min: 0 }),
      second: fc.integer({ max: 59, min: 0 }),
    });

  it.each(ZONES)(
    'is the instant `new Date(y, m, d, h, mi, s, ms)` gives in %s: the earlier of a time that comes twice, a skipped time moved on by the change',
    (zone) => {
      process.env.TZ = zone;
      fc.assert(
        fc.property(wallIn(zone), ({ day: { day }, dayStep, ...time }) => {
          const [year = 0, month = 0, date = 0] = day.split('-').map(Number);
          const parts = { day: date + dayStep, month, year, ...time };
          const expected = new Date(
            year,
            month - 1,
            date + dayStep,
            time.hour,
            time.minute,
            time.second,
            time.millisecond,
          ).getTime();
          expect(instantIn(parts, zone)).toBe(expected);
        }),
        { numRuns: PER_ZONE.wall, seed: seedOf(zone) },
      );
    },
  );

  it.each(ZONES)(
    'is `getTimezoneOffset()` with the sign turned in %s: minutes east of UTC',
    (zone) => {
      process.env.TZ = zone;
      fc.assert(
        fc.property(
          fc.integer({ max: Date.UTC(2040, 0, 1), min: Date.UTC(2000, 0, 1) }),
          (ms) => {
            // `0 -`, not `-`: UTC is 0, never -0
            expect(offsetIn(ms, zone)).toBe(
              0 - new Date(ms).getTimezoneOffset(),
            );
          },
        ),
        { numRuns: PER_ZONE.instant, seed: seedOf(zone) },
      );
    },
  );
});
