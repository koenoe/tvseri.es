import { addDaysUtc, dayKeyIn, zonedParts } from '@tvseri.es/utils';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { SEED, segmentItems, statsZone } from './arbitraries';
import { calculateWhen, type SegmentItem } from './segments';

const RUNS = { numRuns: 200, seed: SEED } as const;

const sum = (values: ReadonlyArray<number>) =>
  values.reduce((total, value) => total + value, 0);

/** Items whose `watchedAt` no other item shares: the ones When counts */
const unbulked = (items: ReadonlyArray<SegmentItem>) =>
  items.filter(
    (item) =>
      items.filter((other) => other.watchedAt === item.watchedAt).length === 1,
  );

describe('calculateWhen', () => {
  it('counts every unbulked watch once in the hours, the weekdays and the episodes', () => {
    fc.assert(
      fc.property(segmentItems(), statsZone, (items, zone) => {
        const when = calculateWhen(items, zone);
        const counted = unbulked(items).length;
        expect(when.episodes).toBe(counted);
        expect(sum(when.hours)).toBe(counted);
        expect(sum(when.weekdays)).toBe(counted);
        expect(when.episodes + when.bulkExcluded).toBe(items.length);
        const daytime = when.daytime ?? { weekday: 0, weekend: 0 };
        expect(daytime.weekday + daytime.weekend).toBeLessThanOrEqual(counted);
      }),
      RUNS,
    );
  });

  it('puts a watch before 05:00 local on the evening before, by the local clock', () => {
    fc.assert(
      fc.property(segmentItems(), statsZone, (items, zone) => {
        const nights = new Map<string, number>();
        for (const item of unbulked(items)) {
          const day = dayKeyIn(item.watchedAt, zone);
          const evening =
            zonedParts(item.watchedAt, zone).hour < 5
              ? addDaysUtc(day, -1)
              : day;
          nights.set(evening, (nights.get(evening) ?? 0) + 1);
        }
        const expected = [...nights]
          .sort(([dateA, a], [dateB, b]) => b - a || dateA.localeCompare(dateB))
          .slice(0, 4)
          .map(([date, episodes]) => ({ date, episodes }));

        const when = calculateWhen(items, zone);
        const ranked = [when.biggestNight, ...when.otherNights]
          .filter((night) => night !== null)
          .map(({ date, episodes }) => ({ date, episodes }));
        expect(ranked).toEqual(expected);
      }),
      RUNS,
    );
  });

  it('keeps 05:30 BST on the day the clocks go forward on that day', () => {
    // 2025-03-30 04:30 UTC is 05:30 BST: past the night, so the 30th
    const when = calculateWhen(
      [
        {
          episodeNumber: 1,
          posterPath: '',
          runtime: 30,
          seasonNumber: 1,
          seriesId: 1,
          slug: 'show',
          title: 'Show',
          watchedAt: Date.parse('2025-03-30T04:30:00Z'),
        },
      ],
      'Europe/London',
    );
    expect(when.biggestNight?.date).toBe('2025-03-30');
  });
});
