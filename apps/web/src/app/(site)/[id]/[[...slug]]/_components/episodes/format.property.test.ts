import fc from 'fast-check';
import { afterEach, describe, expect, it } from 'vitest';

import { dayMonth, dayMonthYear } from '@/lib/format/date';
import { SHORT_WEEKDAYS } from '@/lib/format/months';
import { pad2 } from '@/lib/format/pad2';

import { airDayStart, formatWatchedAt } from './format';

/**
 * The runtime's own zone as the oracle: with `TZ` set to the zone, the
 * Date-based wording before the zone was passed (`getHours()`, local days)
 * and the zoned one give the same text (P9)
 */
const before = {
  airDayStart: (airDate: string) => {
    const [year = 0, month = 1, day = 1] = airDate.split('-').map(Number);
    return new Date(year, month - 1, day).getTime();
  },
  watchedAt: (at: number, now: number) => {
    const date = new Date(at);
    const today = new Date(now);
    const dayNumber = (d: Date) =>
      Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000;
    const diff = dayNumber(today) - dayNumber(date);
    const parts = {
      day: date.getDate(),
      month: date.getMonth(),
      year: date.getFullYear(),
    };
    const day =
      diff === 0
        ? 'Today'
        : diff === 1
          ? 'Yesterday'
          : diff > 1 && diff < 7
            ? SHORT_WEEKDAYS[date.getDay()]
            : parts.year === today.getFullYear()
              ? dayMonth(parts)
              : dayMonthYear(parts);
    return `${day}, ${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
  },
};

const zones = fc.constantFrom(
  'UTC',
  'Europe/London',
  'America/New_York',
  'America/Santiago',
  'Australia/Lord_Howe',
  'Pacific/Chatham',
  'Asia/Kolkata',
);

const instant = fc.integer({
  max: Date.UTC(2035, 0, 1),
  min: Date.UTC(2001, 0, 1),
});

describe('the episodes’ zoned wording matches the runtime’s own in the zone', () => {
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

  it('a watched moment: its day and clock time', () => {
    fc.assert(
      fc.property(
        instant,
        fc.integer({ max: 400 * 86_400_000, min: 0 }),
        zones,
        (at, ago, zone) => {
          process.env.TZ = zone;
          expect(formatWatchedAt(at, at + ago, zone)).toBe(
            before.watchedAt(at, at + ago),
          );
        },
      ),
      { numRuns: 1500, seed: 20261204 },
    );
  });

  it('an air day’s start', () => {
    fc.assert(
      fc.property(instant, zones, (at, zone) => {
        const airDate = new Date(at).toISOString().slice(0, 10);
        process.env.TZ = zone;
        expect(airDayStart(airDate, zone)).toBe(before.airDayStart(airDate));
      }),
      { numRuns: 1500, seed: 20261204 },
    );
  });
});
