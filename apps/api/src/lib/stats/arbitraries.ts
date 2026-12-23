/**
 * fast-check generators for the Stats property tests: zones, instants that
 * crowd the edges where days go wrong (clock changes, New Year, Sunday
 * night) and watches as the year read returns them.
 */

import { addDaysUtc } from '@tvseri.es/utils';
import fc from 'fast-check';

import type { SegmentItem } from './segments';

/** One fixed seed for every Stats property, so a failure replays */
export const SEED = 20261130;

/** The Monday a day's week starts on, both `YYYY-MM-DD` */
export const mondayOf = (day: string) =>
  addDaysUtc(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7));

/**
 * Zones from `timeZoneForCountry` either side of UTC, with and without DST,
 * one that changes at midnight (Santiago) and one a half hour off (Kolkata)
 */
export const statsZone = fc.constantFrom(
  'UTC',
  'Europe/London',
  'America/New_York',
  'America/Santiago',
  'Pacific/Auckland',
  'Asia/Kolkata',
  'Asia/Tokyo',
);

/** Clock changes in 2025 of the zones above (UTC instants) */
const CLOCK_CHANGES = [
  '2025-03-30T01:00:00Z', // London: GMT to BST
  '2025-10-26T01:00:00Z', // London: BST to GMT
  '2025-03-09T07:00:00Z', // New York: EST to EDT
  '2025-11-02T06:00:00Z', // New York: EDT to EST
  '2025-04-06T03:00:00Z', // Santiago: back an hour at midnight
  '2025-09-07T04:00:00Z', // Santiago: midnight skipped
  '2025-04-05T14:00:00Z', // Auckland: NZDT to NZST
  '2025-09-27T14:00:00Z', // Auckland: NZST to NZDT
].map(Date.parse);

const HOUR = 3_600_000;

/** Instants where local days differ from UTC ones: New Year and the turn of a week */
const EDGES = [
  '2025-01-01T00:00:00Z',
  '2026-01-01T00:00:00Z',
  '2025-03-10T00:00:00Z', // a Monday
  '2025-12-29T00:00:00Z', // ISO week 1 of 2026
].map(Date.parse);

/**
 * An instant in 2025 or around it: anywhere in the year, within six hours
 * of a clock change, or within 14 hours (the widest offset) of New Year or
 * a Monday midnight
 */
export const instant2025 = fc.oneof(
  fc.integer({
    max: Date.parse('2026-01-01T14:00:00Z'),
    min: Date.parse('2024-12-31T10:00:00Z'),
  }),
  fc
    .tuple(
      fc.constantFrom(...CLOCK_CHANGES),
      fc.integer({ max: 6 * HOUR, min: -6 * HOUR }),
    )
    .map(([at, delta]) => at + delta),
  fc
    .tuple(
      fc.constantFrom(...EDGES),
      fc.integer({ max: 14 * HOUR, min: -14 * HOUR }),
    )
    .map(([at, delta]) => at + delta),
);

/**
 * Watches as the year read returns them: a few shows, regular seasons, and
 * some marked in one go (a season marked at once shares one `watchedAt`)
 */
export const segmentItems = (
  at: fc.Arbitrary<number> = instant2025,
): fc.Arbitrary<SegmentItem[]> =>
  fc
    .array(
      fc.record({
        at,
        count: fc.oneof(
          { arbitrary: fc.constant(1), weight: 4 },
          fc.integer({ max: 4, min: 2 }),
        ),
        runtime: fc.integer({ max: 70, min: 0 }),
        seasonNumber: fc.integer({ max: 3, min: 1 }),
        seriesId: fc.integer({ max: 5, min: 1 }),
      }),
      { maxLength: 30 },
    )
    .map((marks) =>
      marks.flatMap(({ at: watchedAt, count, ...mark }, index) =>
        Array.from({ length: count }, (_, episode) => ({
          ...mark,
          episodeNumber: index + episode + 1,
          posterPath: `/p${mark.seriesId}.jpg`,
          slug: `show-${mark.seriesId}`,
          title: `Show ${mark.seriesId}`,
          watchedAt,
        })),
      ),
    );
