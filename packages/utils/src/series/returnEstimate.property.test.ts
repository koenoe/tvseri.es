import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { addDaysUtc } from '../time/utc';
import { byExpectedReturn } from './expectedReturn';
import { returnEstimate, returnOutlook } from './returnEstimate';

const RUNS = { numRuns: 300, seed: 20261202 } as const;

const NOW = Date.UTC(2026, 11, 2, 12);
const THIS_MONTH = '2026-12';
const NEXT_MONTH = '2027-01';

/** Up to six season starts, some undated and some to come, a few shared */
const premieres = fc.array(
  fc.oneof(
    fc
      .oneof(
        fc.integer({ max: 400, min: -6000 }),
        fc.constantFrom(-1095, -730, -400, -365, -30, 0, 200),
      )
      .map((n) => addDaysUtc('2026-12-02', n)),
    fc.constant(''),
  ),
  { maxLength: 6 },
);

const input = fc.record({
  listedEpisodes: fc.option(fc.integer({ max: 12, min: 1 }), {
    nil: undefined,
  }),
  network: fc.option(
    fc.constantFrom(
      { id: 49, name: 'HBO' },
      { id: 213, name: 'Netflix' },
      { id: 999_999, name: 'New' },
    ),
    { nil: undefined },
  ),
  premieres,
});

/** The gaps the rules count, the long way: whole months between the last five distinct starts */
const countedGaps = (dates: ReadonlyArray<string>) => {
  const starts = [
    ...new Set(
      dates.map((date) => Date.parse(date)).filter((start) => start <= NOW),
    ),
  ].sort((a, b) => a - b);
  return starts
    .slice(1)
    .map((start, index) =>
      Math.round((start - starts[index]!) / 86_400_000 / 30.44),
    )
    .filter((gap) => gap > 0)
    .slice(-4);
};

describe('returnEstimate', () => {
  it('never starts its window before next month, unless the window has passed: then it is late and Low', () => {
    fc.assert(
      fc.property(input, (show) => {
        const estimate = returnEstimate(show, NOW);
        if (!estimate) return;
        const { from, to } = estimate.window;
        expect(from <= to).toBe(true);
        if (estimate.late) {
          expect(to <= THIS_MONTH).toBe(true);
          expect(estimate.confidence).toBe('low');
          expect(estimate).not.toHaveProperty('listed');
        } else {
          expect(from >= NEXT_MONTH).toBe(true);
        }
      }),
      RUNS,
    );
  });

  it('gives none for a gap over 4 years or gaps more than 18 months apart, and says so', () => {
    fc.assert(
      fc.property(input, (show) => {
        const gaps = countedGaps(show.premieres);
        if (gaps.length === 0) return;
        const min = Math.min(...gaps);
        const max = Math.max(...gaps);
        const outlook = returnOutlook(show, NOW);
        if (max > 48 || max - min > 18) {
          expect(outlook).toEqual({ estimate: null, irregular: { max, min } });
        } else {
          expect(outlook?.estimate).not.toBeNull();
        }
      }),
      RUNS,
    );
  });
});

const show = fc.record({
  favourite: fc.boolean(),
  finishedAt: fc.option(fc.integer({ max: NOW, min: 0 }), { nil: undefined }),
  id: fc.integer(),
  input,
});

const withEstimate = (
  shows: ReadonlyArray<{
    favourite: boolean;
    finishedAt?: number;
    id: number;
    input: Parameters<typeof returnEstimate>[0];
  }>,
) =>
  shows.map(({ input: details, ...item }) => ({
    ...item,
    estimate: returnEstimate(details, NOW),
  }));

describe('byExpectedReturn', () => {
  it('keeps every show: due (latest centre first), upcoming (soonest first), then none (latest finished first), favourites first in a month', () => {
    fc.assert(
      fc.property(
        fc.uniqueArray(show, { maxLength: 12, selector: (item) => item.id }),
        (generated) => {
          const shows = withEstimate(generated);
          const sorted = byExpectedReturn(shows, NOW);
          expect([...sorted].sort((a, b) => a.id - b.id)).toEqual(
            [...shows].sort((a, b) => a.id - b.id),
          );

          const rankOf = (item: (typeof shows)[number]) =>
            !item.estimate ? 2 : item.estimate.centre <= THIS_MONTH ? 0 : 1;
          const ranks = sorted.map(rankOf);
          expect(ranks).toEqual([...ranks].sort((a, b) => a - b));

          sorted.slice(1).forEach((b, index) => {
            const a = sorted[index]!;
            if (rankOf(a) !== rankOf(b)) return;
            if (!a.estimate || !b.estimate) {
              expect(a.finishedAt ?? 0).toBeGreaterThanOrEqual(
                b.finishedAt ?? 0,
              );
              return;
            }
            const [later, sooner] = rankOf(a) === 0 ? [a, b] : [b, a];
            expect(later.estimate!.centre >= sooner.estimate!.centre).toBe(
              true,
            );
            if (a.estimate.centre !== b.estimate.centre) return;
            expect(Number(a.favourite)).toBeGreaterThanOrEqual(
              Number(b.favourite),
            );
          });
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
        ([generated, shuffled]) => {
          // what it sorts by: the centre and favourites, then when finished
          const key = (item: ReturnType<typeof withEstimate>[number]) =>
            JSON.stringify([
              item.estimate?.centre ?? 'none',
              item.estimate ? item.favourite : null,
              item.finishedAt ?? 0,
            ]);
          const a = byExpectedReturn(withEstimate(generated), NOW);
          const b = byExpectedReturn(withEstimate(shuffled), NOW);
          expect(a.map(key)).toEqual(b.map(key));
        },
      ),
      RUNS,
    );
  });
});
