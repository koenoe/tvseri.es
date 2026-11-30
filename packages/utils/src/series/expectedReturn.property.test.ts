import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { addDaysUtc } from '../time/utc';
import { byExpectedReturn } from './expectedReturn';

const RUNS = { numRuns: 300, seed: 20261130 } as const;

const NOW = Date.UTC(2026, 10, 30);

const show = fc.record({
  favourite: fc.boolean(),
  finishedAt: fc.option(fc.integer({ max: NOW, min: 0 }), { nil: undefined }),
  id: fc.integer(),
  seasons: fc.array(
    fc.oneof(
      fc.integer({ max: 900, min: -6000 }).map((n) => ({
        airDate: addDaysUtc('2026-11-30', n),
      })),
      fc.constant({ airDate: '' }),
    ),
    { maxLength: 5 },
  ),
});

/** Its expected return, worked out the long way: last start + median gap */
const expectedOf = (seasons: ReadonlyArray<Readonly<{ airDate: string }>>) => {
  const starts = [
    ...new Set(
      seasons
        .map((season) => Date.parse(season.airDate))
        .filter((start) => start <= NOW),
    ),
  ].sort((a, b) => a - b);
  if (starts.length < 2) {
    return null;
  }
  const gaps = starts.slice(1).map((start, index) => start - starts[index]!);
  gaps.sort((a, b) => a - b);
  const middle = Math.floor(gaps.length / 2);
  const median =
    gaps.length % 2 ? gaps[middle]! : (gaps[middle - 1]! + gaps[middle]!) / 2;
  return starts.at(-1)! + median;
};

describe('byExpectedReturn', () => {
  it('keeps every show, estimates before none, due before upcoming', () => {
    fc.assert(
      fc.property(
        fc.uniqueArray(show, { maxLength: 12, selector: (item) => item.id }),
        (shows) => {
          const sorted = byExpectedReturn(shows, NOW);
          expect([...sorted].sort((a, b) => a.id - b.id)).toEqual(
            [...shows].sort((a, b) => a.id - b.id),
          );

          const thisMonth = new Date(NOW).toISOString().slice(0, 7);
          const rank = sorted.map((item) => {
            const expected = expectedOf(item.seasons);
            if (expected === null) return 2;
            return new Date(expected).toISOString().slice(0, 7) <= thisMonth
              ? 0
              : 1;
          });
          expect(rank).toEqual([...rank].sort((a, b) => a - b));
        },
      ),
      RUNS,
    );
  });

  it('gives the same order whatever order the shows come in', () => {
    fc.assert(
      fc.property(
        fc
          .uniqueArray(show, { maxLength: 12, selector: (item) => item.id })
          .chain((shows) =>
            fc.tuple(
              fc.constant(shows),
              fc.shuffledSubarray(shows, { minLength: shows.length }),
            ),
          ),
        ([shows, shuffled]) => {
          const ids = (items: ReadonlyArray<{ id: number }>) =>
            items.map((item) => item.id);
          const a = byExpectedReturn(shows, NOW);
          const b = byExpectedReturn(shuffled, NOW);
          // Shows the order can't tell apart may sit either way: compare
          // what it sorts by (no estimate: when finished; else the estimate,
          // then favourites first within a month)
          const key = (item: (typeof shows)[number]) => {
            const expected = expectedOf(item.seasons);
            return JSON.stringify(
              expected === null
                ? ['none', item.finishedAt ?? 0]
                : [expected, item.favourite],
            );
          };
          expect(a.map(key)).toEqual(b.map(key));
          expect(ids(a).sort()).toEqual(ids(b).sort());
        },
      ),
      RUNS,
    );
  });
});
