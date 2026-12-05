import { WATCH_SOURCES, type WatchSource } from '@tvseri.es/schemas';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { cameFrom, parseFrom } from './cameFrom';

/**
 * Came from's list over any counts, and `?from=` over any value (History
 * invariants history-28 and the page's half of history-30).
 */

fc.configureGlobal({ numRuns: 300, seed: 20261130 });

const countArb = fc.oneof(fc.constant(0), fc.nat({ max: 5000 }));
/**
 * A source counter can drift below zero (past bug 3eae8afd4: such a source
 * got a row reading "-3 episodes"): it has no episodes
 */
const sourceCountArb = fc.oneof(countArb, fc.integer({ max: -1, min: -50 }));
const countsArb = fc.record({
  sources: fc.record(
    Object.fromEntries(
      WATCH_SOURCES.map((source) => [source, sourceCountArb]),
    ) as Record<WatchSource, fc.Arbitrary<number>>,
  ),
  unknown: countArb,
});

describe('history-28: Came from’s counts add up', () => {
  it('is null exactly when fewer than two sources have episodes', () => {
    fc.assert(
      fc.property(countsArb, (counts) => {
        const named = WATCH_SOURCES.filter(
          (source) => counts.sources[source] > 0,
        );
        expect(cameFrom(counts) === null).toBe(named.length < 2);
      }),
    );
  });

  it('lists the sources with episodes in WATCH_SOURCES order, never one counted below zero, and Everything is every episode', () => {
    fc.assert(
      fc.property(countsArb, (counts) => {
        const list = cameFrom(counts);
        if (!list) {
          return;
        }
        expect(list.rows.map((row) => row.source)).toEqual(
          WATCH_SOURCES.filter((source) => counts.sources[source] > 0),
        );
        expect(
          list.rows.every((row) => row.count === counts.sources[row.source]),
        ).toBe(true);
        const all = WATCH_SOURCES.reduce(
          (sum, source) => sum + Math.max(0, counts.sources[source]),
          0,
        );
        expect(list.everything).toBe(
          list.rows.reduce((sum, row) => sum + row.count, 0) + counts.unknown,
        );
        expect(list.everything).toBe(all + counts.unknown);
        expect(list.unknown).toBe(counts.unknown);
      }),
    );
  });
});

describe('history-30: ?from= takes exactly a source', () => {
  const valueArb = fc.oneof(
    fc.constantFrom(...WATCH_SOURCES),
    fc.string({ maxLength: 14 }),
    fc.constantFrom('netflix', 'Plex', 'CSV', ' here', 'here '),
  );

  it('a source, else null; an array reads its first', () => {
    fc.assert(
      fc.property(
        fc.oneof(
          valueArb,
          fc.array(valueArb, { maxLength: 3 }),
          fc.constant(null),
          fc.constant(undefined),
        ),
        (value) => {
          const first = Array.isArray(value) ? value[0] : value;
          const expected = (WATCH_SOURCES as ReadonlyArray<unknown>).includes(
            first,
          )
            ? first
            : null;
          expect(parseFrom(value)).toBe(expected);
        },
      ),
    );
  });
});
