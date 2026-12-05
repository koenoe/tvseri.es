import { isSnoozed, isStopped, shelvesOf } from '@tvseri.es/utils';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { readLibrary } from '@/lib/library';
import { db } from './db';
import { listItem } from './library';
import { USER_ID } from './seed';

fc.configureGlobal({ numRuns: 150, seed: 20261130 });

const NOW = Date.parse('2026-12-05T12:00:00Z');
const LISTS = [
  'FAVORITES',
  'IN_PROGRESS',
  'UP_TO_DATE',
  'WATCHED',
  'WATCHLIST',
] as const;

type Pref = Readonly<{
  paused?: string;
  pausedAt?: number;
  snoozedUntil?: number;
}>;

/** One show: the lists holding it and its stored prefs, if any */
const showArb = fc.record({
  lists: fc.subarray([...LISTS]),
  pref: fc.option(
    fc.record(
      {
        paused: fc.constantFrom('keep', 'stop', 'hide', 'snooze'),
        pausedAt: fc.integer({ max: NOW, min: NOW - 400 * 86_400_000 }),
        // a snooze that ran out, runs out now, or still holds
        snoozedUntil: fc.constantFrom(NOW - 1, NOW, NOW + 1),
      },
      { requiredKeys: ['paused'] },
    ),
    { nil: null },
  ),
});

const libraryArb = fc.array(showArb, { maxLength: 8 });

type Show = typeof showArb extends fc.Arbitrary<infer T> ? T : never;

const seed = (shows: ReadonlyArray<Show>) => {
  db.reset();
  db.seed(
    'Lists',
    shows.flatMap(({ lists, pref }, index) => [
      ...lists.map((list) => listItem(USER_ID, list, index + 1, 100 + index)),
      ...(pref
        ? [
            {
              ...pref,
              pk: `USER#${USER_ID}`,
              seriesId: index + 1,
              sk: `PREF#SERIES#${index + 1}`,
            },
          ]
        : []),
    ]),
  );
};

describe('the Library’s shelves from the stored prefs (library-3)', () => {
  it('puts a show in progress on exactly one of Watching, Snoozed or Stopped, by isStopped and isSnoozed at the read', async () => {
    await fc.assert(
      fc.asyncProperty(libraryArb, async (shows) => {
        seed(shows);
        const { entries } = await readLibrary(USER_ID, { now: NOW });
        const byId = new Map(entries.map((entry) => [entry.id, entry]));
        for (const [index, { lists, pref }] of shows.entries()) {
          const entry = byId.get(index + 1);
          const stopped = isStopped(pref as Pref | null);
          // Every listed show is an entry, and every stopped one
          expect(entry !== undefined).toBe(lists.length > 0 || stopped);
          if (!entry) {
            continue;
          }
          const on = shelvesOf(entry);
          const inProgress = lists.includes('IN_PROGRESS');
          const snoozed = isSnoozed(pref as Pref | null, NOW);
          expect(on.stopped).toBe(stopped);
          expect(on.snoozed).toBe(inProgress && snoozed);
          expect(on.watching).toBe(inProgress && !stopped && !snoozed);
          if (inProgress) {
            expect(
              [on.watching, on.snoozed, on.stopped].filter(Boolean),
            ).toHaveLength(1);
          }
        }
      }),
    );
  });
});
