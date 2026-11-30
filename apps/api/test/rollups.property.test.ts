import fc from 'fast-check';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  getCacheItem,
  invalidateCacheItemsAsOf,
  setCacheItemAsOf,
} from '@/lib/db/cache';
import type { CalendarInput } from '@/lib/db/watched';
import {
  buildRollups,
  readAllRollups,
  readShowItems,
  readStartedIds,
  writeRollup,
} from '@/lib/rollups';
import { db } from './db';
import { USER_ID } from './seed';
import { watchedRow } from './watchedCounters';

fc.configureGlobal({ seed: 20261130 });

const SHOWS = [9801, 9802, 9803, 9804];

/** One show's watched items: distinct episodes (one item per sort key) */
const itemsOfShow = (minLength: number) =>
  fc
    .uniqueArray(
      fc.record({
        dateUnknown: fc.boolean(),
        episodeNumber: fc.integer({ max: 9999, min: 1 }),
        runtime: fc.option(fc.integer({ max: 90, min: 0 }), { nil: undefined }),
        seasonNumber: fc.oneof(
          { arbitrary: fc.integer({ max: 4, min: 0 }), weight: 5 },
          { arbitrary: fc.constantFrom(30, 2024), weight: 1 },
        ),
        watchedAt: fc.integer({ max: 1_800_000_000_000, min: 1 }),
      }),
      {
        maxLength: 8,
        minLength,
        selector: (item) => `${item.seasonNumber}#${item.episodeNumber}`,
      },
    )
    .map((items) =>
      items.map(
        ({ dateUnknown, runtime, ...item }): CalendarInput => ({
          ...item,
          ...(dateUnknown && { dateUnknown }),
          ...(runtime !== undefined && { runtime }),
        }),
      ),
    );
const showItems = itemsOfShow(0);

/** A user's watched shows and their items, as the nightly read gives them */
const bySeriesArb = fc
  .subarray(SHOWS)
  .chain((ids) =>
    fc
      .tuple(...ids.map(() => itemsOfShow(1)))
      .map(
        (all) => new Map(ids.map((id, index) => [id, { items: all[index]! }])),
      ),
  );

/** Items as a comparable multiset: runtime 0 is no runtime, undated is a flag */
const normal = (items: ReadonlyArray<CalendarInput>) =>
  items
    .map((item) => ({
      dateUnknown: Boolean(item.dateUnknown),
      episodeNumber: item.episodeNumber,
      runtime: item.runtime || 0,
      seasonNumber: item.seasonNumber,
      watchedAt: item.watchedAt,
    }))
    .sort(
      (a, b) =>
        a.seasonNumber - b.seasonNumber || a.episodeNumber - b.episodeNumber,
    );

const seedWatched = (
  bySeries: ReadonlyMap<
    number,
    Readonly<{ items: ReadonlyArray<CalendarInput> }>
  >,
) => {
  db.seed(
    'Watched',
    [...bySeries].flatMap(([seriesId, { items }]) =>
      items.map((item) =>
        watchedRow(
          USER_ID,
          { ...item, seriesId },
          {
            dateUnknown: Boolean(item.dateUnknown),
            runtime: item.runtime,
            sources: {},
            watchedAt: item.watchedAt,
          },
        ),
      ),
    ),
  );
};

beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
});

describe('per-show summaries', () => {
  it("summaries-1: a summary is the newest read's, whatever order the writes land in; an emptied show keeps a tombstone an older write loses to", async () => {
    const write = fc.record({
      asOf: fc.integer({ max: 50, min: 1 }),
      items: fc.oneof(showItems, fc.constant([])),
    });
    await fc.assert(
      fc.asyncProperty(
        fc.array(write, { maxLength: 8, minLength: 1 }),
        async (writes) => {
          db.reset();
          let newest: (typeof writes)[number] | undefined;
          for (const candidate of writes) {
            const applied = await writeRollup(
              USER_ID,
              SHOWS[0]!,
              candidate.items,
              candidate.asOf,
            );
            const expected = !newest || newest.asOf <= candidate.asOf;
            expect(applied).toBe(expected);
            if (expected) {
              newest = candidate;
            }
          }
          const read = await readShowItems(USER_ID, [SHOWS[0]!]);
          expect(normal(read.get(SHOWS[0]!) ?? [])).toEqual(
            normal(newest!.items),
          );
        },
      ),
      { numRuns: 100 },
    );
  });

  it('summaries-2/3: a build stores what it read, a second build with the same read writes nothing, and only a user with a show gets the completion row', async () => {
    await fc.assert(
      fc.asyncProperty(bySeriesArb, async (bySeries) => {
        db.reset();
        expect(await readAllRollups(USER_ID)).toBeNull();
        const first = await buildRollups(USER_ID, bySeries, 100);
        expect(first).toBe(bySeries.size);
        expect(await buildRollups(USER_ID, bySeries, 200)).toBe(0);

        const all = await readAllRollups(USER_ID);
        if (bySeries.size === 0) {
          expect(all).toBeNull();
          expect(db.dump('Lists')).toEqual([]);
          return;
        }
        expect(all).not.toBeNull();
        for (const [id, { items }] of bySeries) {
          const stored = all!.get(id);
          expect(stored).not.toBe('overflow');
          expect(normal(stored as ReadonlyArray<CalendarInput>)).toEqual(
            normal(items),
          );
        }
        // Complete: a show without a summary has nothing watched, no read
        const other = SHOWS.find((id) => !bySeries.has(id));
        if (other !== undefined) {
          const before = db.calls.length;
          expect((await readShowItems(USER_ID, [other])).get(other)).toEqual(
            [],
          );
          expect(
            db.calls
              .slice(before)
              .some((call) => call.constructor.name === 'QueryCommand'),
          ).toBe(false);
        }
      }),
      { numRuns: 80 },
    );
  });

  it('summaries-2: a later build from a changed read rewrites exactly the shows that changed, to what it read', async () => {
    type Change = 'same' | 'runtime' | 'undated' | 'time' | 'drop' | 'empty';
    const change = fc.constantFrom<Change>(
      'same',
      'runtime',
      'undated',
      'time',
      'drop',
      'empty',
    );
    const changed = (
      items: ReadonlyArray<CalendarInput>,
      how: Change,
    ): ReadonlyArray<CalendarInput> => {
      const [head, ...rest] = items;
      if (!head || how === 'same') return items;
      if (how === 'empty') return [];
      if (how === 'drop') return rest;
      const edited: CalendarInput =
        how === 'runtime'
          ? { ...head, runtime: (head.runtime ?? 0) + 1 }
          : how === 'undated'
            ? { ...head, dateUnknown: !head.dateUnknown }
            : { ...head, watchedAt: head.watchedAt + 1 };
      return [edited, ...rest];
    };
    await fc.assert(
      fc.asyncProperty(
        bySeriesArb,
        fc.array(change, {
          maxLength: SHOWS.length,
          minLength: SHOWS.length,
        }),
        async (first, changes) => {
          db.reset();
          await buildRollups(USER_ID, first, 100);
          const second = new Map(
            [...first].flatMap(([id, { items }]) => {
              const next = changed(items, changes[SHOWS.indexOf(id)]!);
              // A show with nothing watched left drops out of the read
              return next.length > 0 ? [[id, { items: next }] as const] : [];
            }),
          );
          const expected = [...first].filter(
            ([id, { items }]) =>
              JSON.stringify(normal(items)) !==
              JSON.stringify(normal(second.get(id)?.items ?? [])),
          ).length;
          expect(await buildRollups(USER_ID, second, 200)).toBe(expected);
          const all = await readAllRollups(USER_ID);
          for (const id of first.keys()) {
            expect(
              normal(all?.get(id) as ReadonlyArray<CalendarInput>),
            ).toEqual(normal(second.get(id)?.items ?? []));
          }
        },
      ),
      { numRuns: 80 },
    );
  });

  it('summaries-3: until the summaries are complete, a show without one is read from its items', async () => {
    await fc.assert(
      fc.asyncProperty(
        bySeriesArb,
        fc.array(fc.boolean(), {
          maxLength: SHOWS.length,
          minLength: SHOWS.length,
        }),
        async (bySeries, written) => {
          db.reset();
          seedWatched(bySeries);
          for (const [index, id] of SHOWS.entries()) {
            const items = bySeries.get(id)?.items;
            if (items && written[index]) {
              await writeRollup(USER_ID, id, items, 100);
            }
          }
          const read = await readShowItems(USER_ID, SHOWS);
          for (const id of SHOWS) {
            expect(normal(read.get(id) ?? [])).toEqual(
              normal(bySeries.get(id)?.items ?? []),
            );
          }
        },
      ),
      { numRuns: 60 },
    );
  });

  it('summaries-4: started shows come from any summary holding a regular episode, complete or not', async () => {
    await fc.assert(
      fc.asyncProperty(bySeriesArb, async (bySeries) => {
        db.reset();
        for (const [id, { items }] of bySeries) {
          await writeRollup(USER_ID, id, items, 100);
        }
        const expected = [...bySeries]
          .filter(([, { items }]) =>
            items.some((item) => item.seasonNumber > 0),
          )
          .map(([id]) => id)
          .sort((a, b) => a - b);
        expect(await readStartedIds(USER_ID)).toEqual(expected);
      }),
      { numRuns: 80 },
    );
  });
});

describe('the years cache (summaries-5)', () => {
  it('stores a value read from asOf only when no clear at or after asOf came first', async () => {
    // A clear carries Date.now() after the write it is for, so clears
    // arrive in time order; reads start and finish whenever
    const step = fc.oneof(
      fc.record({
        asOf: fc.integer({ max: 40, min: 1 }),
        kind: fc.constant('set' as const),
        value: fc.nat({ max: 99 }),
      }),
      fc.record({
        gap: fc.integer({ max: 6, min: 0 }),
        kind: fc.constant('clear' as const),
      }),
    );
    await fc.assert(
      fc.asyncProperty(fc.array(step, { maxLength: 12 }), async (steps) => {
        db.reset();
        let clock = 1;
        let lastClear = 0;
        let stored:
          | Readonly<{ asOf: number; value: number | null }>
          | undefined;
        for (const s of steps) {
          if (s.kind === 'clear') {
            clock += s.gap;
            lastClear = clock;
            await invalidateCacheItemsAsOf(['years'], clock);
            stored = { asOf: clock, value: null };
            continue;
          }
          const applied = await setCacheItemAsOf('years', s.value, s.asOf);
          expect(applied).toBe(!stored || stored.asOf < s.asOf);
          if (applied) {
            expect(s.asOf).toBeGreaterThan(lastClear);
            stored = { asOf: s.asOf, value: s.value };
          }
        }
        const value = await getCacheItem<number>('years');
        expect(value ?? null).toBe(stored?.value ?? null);
      }),
      { numRuns: 100 },
    );
  });
});
