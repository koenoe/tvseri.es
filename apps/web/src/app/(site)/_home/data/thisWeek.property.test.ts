import type { ComingUpItem } from '@tvseri.es/schemas';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { thisWeekOf } from '@/lib/home/thisWeek';

const RUNS = { numRuns: 300, seed: 20261130 } as const;

/** An airing of one of a few shows, from last week to a fortnight on */
const anAiring: fc.Arbitrary<ComingUpItem> = fc
  .record({
    daysToGo: fc.integer({ max: 14, min: -7 }),
    episode: fc.integer({ max: 10, min: 1 }),
    seriesId: fc.integer({ max: 5, min: 1 }),
  })
  .map(({ daysToGo, episode, seriesId }) => ({
    date: `day ${daysToGo}`,
    daysToGo,
    episode,
    kind: 'episode',
    onWatchlist: false,
    posterImage: '',
    provider: null,
    release: 'weekly',
    season: 1,
    seriesId,
    slug: `show-${seriesId}`,
    title: `Show ${seriesId}`,
  }));
// `size: 'max'`: fast-check otherwise stops near ten, and a week of more
// than eight tickets (the cut) would rarely turn up
const comingUp = fc.array(anAiring, { maxLength: 30, size: 'max' });

describe('thisWeekOf (properties, home-15)', () => {
  it('draws the soonest eight of a week of three series or more: day by day from today, each day in the read’s order, one show on two days as two', () => {
    fc.assert(
      fc.property(comingUp, (read) => {
        // the model: walk the week a day at a time and deal until eight
        const all = [0, 1, 2, 3, 4, 5, 6].flatMap((day) =>
          read.filter((item) => item.daysToGo === day),
        );
        const series = new Set(all.map((item) => item.seriesId));
        const expected = series.size < 3 ? [] : all.slice(0, 8);
        const week = thisWeekOf(read);
        expect(week).toHaveLength(expected.length);
        week.forEach((item, index) => {
          expect(item).toBe(expected[index]);
        });
      }),
      RUNS,
    );
  });

  it('leaves the read as it was', () => {
    fc.assert(
      fc.property(comingUp, (read) => {
        const before = [...read];
        thisWeekOf(read);
        expect(read).toEqual(before);
        read.forEach((item, index) => {
          expect(item).toBe(before[index]);
        });
      }),
      RUNS,
    );
  });
});
