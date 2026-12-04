import { MIN_WATCHED_AT } from '@tvseri.es/schemas';
import fc from 'fast-check';
import { afterEach, describe, expect, it } from 'vitest';

import { viewerTimeZone } from '@/lib/format/viewerZone';

import { releaseWatchedAt } from './server/batch';
import { lastWeekend, toMarkWhen, type WhenChoice } from './when';

/** The run's own zone, passed as the browser passes its own */
const ZONE = viewerTimeZone();

fc.configureGlobal({ numRuns: 400, seed: 20261130 });

/** Any moment from 2001 to 2035, in whatever zone the run is in */
const now = fc.integer({
  max: Date.UTC(2035, 0, 1),
  min: Date.UTC(2001, 0, 1),
});

const localMidnight = (at: number) => {
  const date = new Date(at);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
};

const nextDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);

describe('the picker’s dates (marking-35)', () => {
  it('Yesterday, Last weekend and a picked day are never after now', () => {
    fc.assert(
      fc.property(now, fc.integer({ max: 400, min: -400 }), (at, days) => {
        const day = new Date(at + days * 86_400_000);
        for (const choice of [
          { kind: 'yesterday' as const },
          { kind: 'weekend' as const },
          { day, kind: 'day' as const },
        ]) {
          const when = toMarkWhen(choice, at, ZONE);
          expect(when.kind).toBe('date');
          if (when.kind === 'date') {
            expect(when.watchedAt).toBeLessThanOrEqual(at);
          }
        }
      }),
    );
  });

  it('Yesterday is the same local clock time one calendar day earlier', () => {
    fc.assert(
      fc.property(now, (at) => {
        const when = toMarkWhen({ kind: 'yesterday' }, at, ZONE);
        const today = new Date(at);
        const before = new Date(when.kind === 'date' ? when.watchedAt : at);
        // the day before by the calendar, not 24 hours (DST days run 23 or 25)
        expect(nextDay(localMidnight(before.getTime())).getTime()).toBe(
          localMidnight(at).getTime(),
        );
        // the same wall clock, unless a clock change skipped that time then
        const probe = new Date(
          before.getFullYear(),
          before.getMonth(),
          before.getDate(),
          today.getHours(),
          today.getMinutes(),
        );
        const exists =
          probe.getHours() === today.getHours() &&
          probe.getMinutes() === today.getMinutes();
        if (exists) {
          expect([
            before.getHours(),
            before.getMinutes(),
            before.getSeconds(),
            before.getMilliseconds(),
          ]).toEqual([
            today.getHours(),
            today.getMinutes(),
            today.getSeconds(),
            today.getMilliseconds(),
          ]);
        }
      }),
    );
  });

  it('a picked day is 21:00 local on that day, or now when that is later', () => {
    fc.assert(
      fc.property(now, fc.integer({ max: 400, min: -400 }), (at, days) => {
        const day = new Date(at + days * 86_400_000);
        const when = toMarkWhen({ day, kind: 'day' }, at, ZONE);
        const evening = new Date(when.kind === 'date' ? when.watchedAt : 0);
        if (when.kind === 'date' && when.watchedAt < at) {
          expect(localMidnight(evening.getTime()).getTime()).toBe(
            localMidnight(day.getTime()).getTime(),
          );
          expect(evening.getHours()).toBe(21);
          expect(evening.getMinutes()).toBe(0);
        } else {
          // tonight's 21:00 hasn't come yet, or the day is in the future
          expect(when).toEqual({ kind: 'date', watchedAt: at });
          expect(
            new Date(
              day.getFullYear(),
              day.getMonth(),
              day.getDate(),
              21,
            ).getTime(),
          ).toBeGreaterThanOrEqual(at);
        }
      }),
    );
  });

  it('Last weekend is the Saturday of the last weekend that is over, at 21:00 local', () => {
    fc.assert(
      fc.property(now, (at) => {
        const saturday = lastWeekend(at, ZONE);
        const sunday = nextDay(saturday);
        const today = localMidnight(at);
        expect(saturday.getDay()).toBe(6);
        // its Sunday is over, and the next weekend's isn't
        expect(nextDay(sunday).getTime()).toBeLessThanOrEqual(today.getTime());
        const followingSunday = new Date(
          sunday.getFullYear(),
          sunday.getMonth(),
          sunday.getDate() + 7,
        );
        expect(nextDay(followingSunday).getTime()).toBeGreaterThan(
          today.getTime(),
        );
        const when = toMarkWhen({ kind: 'weekend' }, at, ZONE);
        const evening = new Date(
          saturday.getFullYear(),
          saturday.getMonth(),
          saturday.getDate(),
          21,
        ).getTime();
        expect(when).toEqual({
          kind: 'date',
          watchedAt: Math.min(evening, at),
        });
      }),
    );
  });
});

describe('releaseWatchedAt (marking-35)', () => {
  it('is local noon of the air date when that lies between 2000 and now, else now', () => {
    fc.assert(
      fc.property(
        fc.integer({ max: 20_500, min: 9_000 }),
        fc.integer({ max: 840, min: -840 }),
        now,
        (airDay, offset, at) => {
          const airDate = new Date(airDay * 86_400_000)
            .toISOString()
            .slice(0, 10);
          const noon = airDay * 86_400_000 + 12 * 3_600_000 + offset * 60_000;
          const expected = noon >= MIN_WATCHED_AT && noon <= at ? noon : at;
          expect(releaseWatchedAt(airDate, offset, at)).toBe(expected);
        },
      ),
    );
  });

  it('is now without a date that parses', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(undefined, '', 'TBA', '20-1-1'),
        now,
        (date, at) => {
          expect(releaseWatchedAt(date, 0, at)).toBe(at);
        },
      ),
    );
  });
});

/**
 * The Date-based picker dates before the zone was passed: in a runtime in
 * the zone, the zoned ones must give the same instants (Date's own rules for
 * a time the clocks skip or repeat included)
 */
const before = {
  dayOffset: (date: Date | number, days: number) => {
    const day = new Date(date);
    return new Date(day.getFullYear(), day.getMonth(), day.getDate() + days);
  },
  evening: (day: Date, now: number) =>
    Math.min(
      new Date(day.getFullYear(), day.getMonth(), day.getDate(), 21).getTime(),
      now,
    ),
  lastWeekend: (now: number) => {
    const today = before.dayOffset(now, 0);
    const daysSinceSunday = today.getDay() === 0 ? 7 : today.getDay();
    return before.dayOffset(today, -daysSinceSunday - 1);
  },
  yesterday: (now: number) => {
    const date = new Date(now);
    date.setDate(date.getDate() - 1);
    return date.getTime();
  },
};

describe('the picker’s dates in a passed zone match the runtime’s own (P9)', () => {
  const runtimeZone = process.env.TZ;
  afterEach(() => {
    // unset is the runtime's own zone: assigning undefined would name one
    if (runtimeZone === undefined) {
      delete process.env.TZ;
    } else {
      process.env.TZ = runtimeZone;
    }
  });

  const zones = fc.constantFrom(
    'UTC',
    'Europe/London',
    'America/New_York',
    'America/Santiago',
    'Australia/Lord_Howe',
    'Pacific/Auckland',
    'Asia/Kolkata',
  );

  it('the oracle follows TZ in this worker', () => {
    const july = Date.UTC(2026, 6, 1);
    process.env.TZ = 'America/Santiago';
    const santiago = new Date(july).getTimezoneOffset();
    process.env.TZ = 'Australia/Lord_Howe';
    expect(new Date(july).getTimezoneOffset()).not.toBe(santiago);
  });

  it('Yesterday, Last weekend, a picked day and release dates', () => {
    fc.assert(
      fc.property(
        now,
        fc.integer({ max: 400, min: -400 }),
        zones,
        (at, days, zone) => {
          process.env.TZ = zone;
          const day = new Date(at + days * 86_400_000);
          expect(lastWeekend(at, zone)).toEqual(before.lastWeekend(at));
          const choices: ReadonlyArray<WhenChoice> = [
            { kind: 'yesterday' },
            { kind: 'weekend' },
            { day, kind: 'day' },
            { kind: 'release' },
          ];
          expect(choices.map((choice) => toMarkWhen(choice, at, zone))).toEqual(
            [
              { kind: 'date', watchedAt: before.yesterday(at) },
              {
                kind: 'date',
                watchedAt: before.evening(before.lastWeekend(at), at),
              },
              { kind: 'date', watchedAt: before.evening(day, at) },
              {
                kind: 'release',
                tzOffsetMinutes: new Date(at).getTimezoneOffset(),
              },
            ],
          );
        },
      ),
      { numRuns: 1500 },
    );
  });
});
