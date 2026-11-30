import { WATCH_SOURCES } from '@tvseri.es/schemas';
import { dayKeyIn } from '@tvseri.es/utils';
import fc from 'fast-check';

import type { MonthKey } from './diary';
import type { DiaryItem } from './views';

/**
 * fast-check arbitraries for the History diary's property tests (test-only).
 */

/**
 * Zones an owner can be in, chosen for their edges: DST in either
 * hemisphere, changes at local midnight (Santiago, Havana, Beirut,
 * Asuncion, Cairo, São Paulo before 2019, Dhaka in 2009), half- and
 * quarter-hour offsets, a 30-minute DST (Lord Howe), offsets near ±12/14
 * and a day Samoa skipped (30 Dec 2011).
 */
const ZONES = [
  'UTC',
  'Europe/London',
  'Europe/Lisbon',
  'America/New_York',
  'America/Los_Angeles',
  'America/St_Johns',
  'America/Santiago',
  'America/Havana',
  'America/Asuncion',
  'America/Sao_Paulo',
  'Asia/Beirut',
  'Asia/Dhaka',
  'Asia/Tehran',
  'Asia/Kolkata',
  'Asia/Kathmandu',
  'Africa/Cairo',
  'Australia/Sydney',
  'Australia/Lord_Howe',
  'Pacific/Auckland',
  'Pacific/Chatham',
  'Pacific/Apia',
  'Pacific/Kiritimati',
  'Pacific/Pago_Pago',
] as const;

export const zoneArb = fc.constantFrom(...ZONES);

/** Every edge zone, for checks that walk them all */
export const EDGE_ZONES: ReadonlyArray<string> = ZONES;

/**
 * The months from 2000 to 2025 whose 1st has no local midnight in an edge
 * zone (the clocks went forward at 00:00). `startOfDayIn` answers an hour
 * early there, kept as it was (packages/utils zoned.test.ts): the month
 * starts at 23:00 on the last day of the one before, and that hour falls
 * in neither month's local days. Found by walking every zone and month.
 */
export const SKIPPED_MIDNIGHT_MONTHS: ReadonlySet<string> = new Set([
  'America/Asuncion 2000-10',
  'America/Asuncion 2002-09',
  'America/Asuncion 2017-10',
  'America/Asuncion 2023-10',
  'America/Havana 2001-04',
  'America/Havana 2012-04',
]);

/** Past dates only, so a tzdata update can't change an answer */
export const FIRST_YEAR = 2000;
export const LAST_YEAR = 2025;

export const monthKeyArb: fc.Arbitrary<MonthKey> = fc
  .record({
    month: fc.integer({ max: 12, min: 1 }),
    year: fc.integer({ max: LAST_YEAR, min: FIRST_YEAR }),
  })
  .map(({ month, year }) => `${year}-${String(month).padStart(2, '0')}`);

export const HOUR = 3_600_000;

/**
 * An instant near a month boundary (within 40 hours of a 1st at UTC
 * midnight), where every zone's month starts: uniform instants almost
 * never land there.
 */
export const nearMonthStartArb = fc
  .record({
    month: fc.integer({ max: 11, min: 0 }),
    offset: fc.integer({ max: 40 * HOUR, min: -40 * HOUR }),
    year: fc.integer({ max: LAST_YEAR, min: FIRST_YEAR }),
  })
  .map(({ month, offset, year }) => Date.UTC(year, month, 1) + offset)
  .filter((ms) => ms >= Date.UTC(FIRST_YEAR, 0, 1));

/** Any instant from 2000 to the end of 2025 */
export const instantArb = fc.integer({
  max: Date.UTC(LAST_YEAR + 1, 0, 1) - 1,
  min: Date.UTC(FIRST_YEAR, 0, 1),
});

/** UTC times of day a grid instant takes: around midnight and midday */
const GRID = [0, 0.5, 9, 12, 21, 23.5].map((hours) => hours * HOUR);

/**
 * When an item was watched, within `spanDays` of `base`: mostly on the
 * first few days and at a few shared times (so rows hold runs, bulk marks
 * and ties), else anywhere
 */
const watchedAtArb = (base: number, spanDays = 70) =>
  fc
    .record({
      day: fc.oneof(
        fc.integer({ max: Math.min(2, spanDays), min: 0 }),
        fc.integer({ max: spanDays, min: 0 }),
      ),
      time: fc.oneof(
        fc.constantFrom(...GRID),
        fc.integer({ max: 24 * HOUR - 1, min: 0 }),
      ),
    })
    .map(({ day, time }) => base + day * 24 * HOUR + time);

/** A source as the diary sees it: one of `WATCH_SOURCES`, or none (unknown) */
const sourceArb = fc.option(fc.constantFrom(...WATCH_SOURCES), {
  nil: undefined,
});

type ItemOptions = Readonly<{
  base?: number;
  spanDays?: number;
  shows?: number;
  specials?: boolean;
}>;

/**
 * A diary item: a few shows, low season and episode numbers (so items
 * collide on show, day and episode), any source, `lastImport` only on a
 * CSV item (as `toDiaryItem` gives it).
 */
export const diaryItemArb = ({
  base = Date.UTC(2024, 2, 1),
  shows = 4,
  spanDays = 70,
  specials = true,
}: ItemOptions = {}): fc.Arbitrary<DiaryItem> =>
  fc
    .record({
      episodeNumber: fc.integer({ max: 6, min: 1 }),
      episodeTitle: fc.constantFrom('', 'Pilot', 'Finale'),
      lastImport: fc.boolean(),
      posterImage: fc.option(fc.constant('https://img.example/p.jpg'), {
        nil: undefined,
      }),
      runtime: fc.integer({ max: 90, min: 0 }),
      seasonNumber: fc.integer({ max: 3, min: specials ? 0 : 1 }),
      seriesId: fc.integer({ max: shows, min: 1 }),
      source: sourceArb,
      watchedAt: watchedAtArb(base, spanDays),
    })
    .map(({ lastImport, source, ...rest }) => ({
      ...rest,
      slug: `show-${rest.seriesId}`,
      title: `Show ${rest.seriesId}`,
      ...(source ? { source } : {}),
      ...(source === 'csv' && lastImport ? { lastImport: true as const } : {}),
    }));

/** The diary's dedupe identity of an item */
export const identityOf = (item: DiaryItem) =>
  `${item.seriesId}:${item.seasonNumber}:${item.episodeNumber}:${item.watchedAt}`;

/** The first of each identity, in order */
export const uniqueItems = (items: ReadonlyArray<DiaryItem>) => {
  const seen = new Set<string>();
  return items.filter((item) => {
    const id = identityOf(item);
    if (seen.has(id)) {
      return false;
    }
    seen.add(id);
    return true;
  });
};

/**
 * Items as stored: one record per user and episode (the Watched table's
 * key), so no episode appears twice
 */
export const storedItemsArb = (options?: ItemOptions, maxLength = 40) =>
  fc.uniqueArray(diaryItemArb(options), {
    maxLength,
    selector: (item) =>
      `${item.seriesId}:${item.seasonNumber}:${item.episodeNumber}`,
    size: 'medium',
  });

type YearCount = {
  episodes: number;
  months: Array<{ episodes: number; minutes: number }>;
};

/**
 * `/stats/years` as the API folds it (apps/api/src/lib/stats/calendar.ts):
 * dated regular episodes only, specials never, per local month; a year's
 * total is its months'; newest year first
 */
export const yearsOf = (items: ReadonlyArray<DiaryItem>, timeZone: string) => {
  const byYear = new Map<number, YearCount>();
  for (const item of items) {
    if (item.seasonNumber === 0) {
      continue;
    }
    const day = dayKeyIn(item.watchedAt, timeZone);
    const year = Number(day.slice(0, 4));
    let count = byYear.get(year);
    if (!count) {
      count = {
        episodes: 0,
        months: Array.from({ length: 12 }, () => ({ episodes: 0, minutes: 0 })),
      };
      byYear.set(year, count);
    }
    const stats = count.months[Number(day.slice(5, 7)) - 1] as {
      episodes: number;
      minutes: number;
    };
    count.episodes += 1;
    stats.episodes += 1;
    stats.minutes += item.runtime;
  }
  return [...byYear]
    .sort(([a], [b]) => b - a)
    .map(([year, count]) => ({ ...count, year }));
};
