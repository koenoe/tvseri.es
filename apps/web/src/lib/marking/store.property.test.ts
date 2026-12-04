import type { LibraryIds } from '@tvseri.es/schemas';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { regularWatchedCount } from './progress';
import { applyOp, applyPending, seedToBase, withMembership } from './state';
import { createMarkingStore, type SeriesEntry } from './store';
import { codeIn, record, seasons, storedItem } from './testing/arbitraries';
import type { MarkingOp, SeasonInfo, SeriesSeed } from './types';

fc.configureGlobal({ numRuns: 200, seed: 20261130 });

const SHOW = 7;

/** One step a page and its commands take on the store */
type Step =
  | Readonly<{ kind: 'seed'; seed: SeriesSeed; key: string }>
  | Readonly<{ kind: 'begin'; op: MarkingOp }>
  | Readonly<{
      kind: 'settle';
      pick: number;
      corrections: ReadonlyArray<MarkingOp>;
      at?: number;
      replace: boolean;
    }>
  | Readonly<{ kind: 'fail'; pick: number }>
  | Readonly<{ kind: 'correct'; ops: ReadonlyArray<MarkingOp>; at?: number }>
  | Readonly<{ kind: 'countSaved'; episodes: number }>;

const stepsFor = (list: ReadonlyArray<SeasonInfo>): fc.Arbitrary<Step> => {
  const code = codeIn(list);
  const op: fc.Arbitrary<MarkingOp> = fc.oneof(
    fc
      .dictionary(code, record, { maxKeys: 3 })
      .map((records) => ({ kind: 'mark' as const, records })),
    fc.record({
      codes: fc.uniqueArray(code, { maxLength: 3 }),
      kind: fc.constantFrom(
        'unmark' as const,
        'skip' as const,
        'unskip' as const,
      ),
    }),
  );
  const time = fc.option(fc.integer({ max: 60, min: 0 }), { nil: undefined });
  const seed: fc.Arbitrary<SeriesSeed> = fc.record(
    {
      fetchedAt: fc.integer({ max: 60, min: 1 }),
      over: fc.boolean(),
      seasons: fc.constant(list),
      seriesId: fc.constant(SHOW),
      status: fc.record({
        isFavorited: fc.boolean(),
        isWatchlisted: fc.boolean(),
        prefs: fc.record({
          firstTrackingAnsweredAt: fc.constant(null),
          neverAskBefore: fc.boolean(),
          skipped: fc.uniqueArray(code, { maxLength: 3 }),
        }),
      }),
      watched: fc.array(
        storedItem.map((item) => ({
          ...item,
          seasonNumber: item.seasonNumber % 5,
        })),
        { maxLength: 4 },
      ),
    },
    // a signed-out or seasons-only seed has no fetchedAt
    { requiredKeys: ['over', 'seasons', 'seriesId'] },
  );
  return fc.oneof(
    fc.record({
      key: fc.constantFrom('a', 'b', 'c'),
      kind: fc.constant('seed' as const),
      seed,
    }),
    {
      arbitrary: fc.record({ kind: fc.constant('begin' as const), op }),
      weight: 3,
    },
    {
      arbitrary: fc.record({
        at: time,
        corrections: fc.array(op, { maxLength: 2 }),
        kind: fc.constant('settle' as const),
        pick: fc.nat(),
        replace: fc.boolean(),
      }),
      weight: 2,
    },
    fc.record({ kind: fc.constant('fail' as const), pick: fc.nat() }),
    fc.record({
      at: time,
      kind: fc.constant('correct' as const),
      ops: fc.array(op, { maxLength: 2 }),
    }),
    fc.record({
      episodes: fc.integer({ max: 3, min: -1 }),
      kind: fc.constant('countSaved' as const),
    }),
  );
};

const scenario = seasons.chain((list) =>
  fc.record({
    first: fc.constant<SeriesSeed>({
      fetchedAt: 1,
      over: false,
      seasons: list,
      seriesId: SHOW,
      status: {
        isFavorited: false,
        isWatchlisted: false,
        prefs: {
          firstTrackingAnsweredAt: null,
          neverAskBefore: false,
          skipped: [],
        },
      },
      watched: [],
    }),
    steps: fc.array(stepsFor(list), { maxLength: 25 }),
  }),
);

describe('the marking store (marking-5, -6, -29)', () => {
  it('follows its model: views, versions, seeds, settles, failures and the saved count', () => {
    fc.assert(
      fc.property(scenario, ({ first, steps }) => {
        const store = createMarkingStore();
        store.getState().seed(first, 'first');
        let saved = 0;
        for (const step of steps) {
          const before = store.getState().series[SHOW]!;
          const pendingId = (pick: number) =>
            before.pending.length === 0
              ? -1
              : before.pending[pick % before.pending.length]!.id;
          let expected: Pick<SeriesEntry, 'base' | 'pending' | 'version'>;
          switch (step.kind) {
            case 'seed': {
              store.getState().seed(step.seed, step.key);
              const ignored =
                before.seedKey === step.key ||
                (step.seed.fetchedAt ?? 0) <= before.version;
              expected = ignored
                ? before
                : {
                    base: seedToBase(step.seed),
                    pending: before.pending,
                    version: step.seed.fetchedAt!,
                  };
              break;
            }
            case 'begin': {
              const id = store.getState().begin(SHOW, step.op);
              expected = {
                ...before,
                pending: [...before.pending, { id, op: step.op }],
              };
              break;
            }
            case 'settle': {
              const id = pendingId(step.pick);
              store.getState().settle(SHOW, id, step.corrections, step.at, {
                replace: step.replace,
              });
              const settled = before.pending.find((item) => item.id === id);
              const ops = [
                ...(settled && !step.replace ? [settled.op] : []),
                ...step.corrections,
              ];
              const base = ops.reduce(applyOp, before.base);
              saved +=
                regularWatchedCount(base) - regularWatchedCount(before.base);
              expected = {
                base,
                pending: before.pending.filter((item) => item.id !== id),
                version: Math.max(before.version, step.at ?? 0),
              };
              break;
            }
            case 'fail': {
              const id = pendingId(step.pick);
              store.getState().fail(SHOW, id);
              expected = {
                ...before,
                pending: before.pending.filter((item) => item.id !== id),
              };
              break;
            }
            case 'correct': {
              store.getState().correct(SHOW, step.ops, step.at);
              const base = step.ops.reduce(applyOp, before.base);
              saved +=
                regularWatchedCount(base) - regularWatchedCount(before.base);
              expected =
                step.ops.length === 0
                  ? before
                  : {
                      base,
                      pending: before.pending,
                      version: Math.max(before.version, step.at ?? 0),
                    };
              break;
            }
            case 'countSaved':
              store.getState().countSaved(step.episodes);
              saved += step.episodes;
              expected = before;
              break;
          }
          const after = store.getState().series[SHOW]!;
          expect(after.base).toEqual(expected.base);
          expect(after.pending).toEqual(expected.pending);
          expect(after.version).toBe(expected.version);
          expect(after.version).toBeGreaterThanOrEqual(before.version);
          expect(after.view).toEqual(applyPending(after.base, after.pending));
          expect(store.getState().episodesSaved).toBe(saved);
        }
      }),
    );
  });

  it('a seed without fetchedAt only seeds a show the store lacks', () => {
    fc.assert(
      fc.property(scenario, ({ first }) => {
        const store = createMarkingStore();
        const { fetchedAt: _, ...unversioned } = first;
        store.getState().seed(unversioned, 'signed-out');
        expect(store.getState().series[SHOW]?.version).toBe(0);
        const created = store.getState().series[SHOW];
        store.getState().seed({ ...unversioned, watched: [] }, 'another');
        expect(store.getState().series[SHOW]).toBe(created);
      }),
    );
  });
});

const ids = (watchlist: ReadonlyArray<number>): LibraryIds => ({
  favorites: [],
  inProgress: [],
  watched: [],
  watchlist,
});

type LibraryStep =
  | Readonly<{ kind: 'load' }>
  | Readonly<{ kind: 'loaded'; watchlist: ReadonlyArray<number> }>
  | Readonly<{ kind: 'error' }>
  | Readonly<{ kind: 'change'; seriesId: number; on: boolean }>;

describe('the library ids (marking-28)', () => {
  it('apply a change made during the load on top of the loaded ids, in order, and drop it on a failed load', () => {
    const step: fc.Arbitrary<LibraryStep> = fc.oneof(
      fc.constant({ kind: 'load' as const }),
      fc.record({
        kind: fc.constant('loaded' as const),
        watchlist: fc
          .uniqueArray(fc.integer({ max: 6, min: 1 }), {
            maxLength: 3,
          })
          .map((list) => [...list].sort((a, b) => a - b)),
      }),
      fc.constant({ kind: 'error' as const }),
      {
        arbitrary: fc.record({
          kind: fc.constant('change' as const),
          on: fc.boolean(),
          seriesId: fc.integer({ max: 6, min: 1 }),
        }),
        weight: 3,
      },
    );
    fc.assert(
      fc.property(fc.array(step, { maxLength: 15 }), (steps) => {
        const store = createMarkingStore();
        // the model: the ids, or the changes waiting for them
        let model: LibraryIds | null = null;
        let loading = false;
        let waiting: Array<(ids: LibraryIds) => LibraryIds> = [];
        for (const each of steps) {
          if (each.kind === 'load') {
            store.getState().setLibrary({ status: 'loading' });
            loading = true;
            model = null;
          } else if (each.kind === 'loaded') {
            store
              .getState()
              .setLibrary({ ids: ids(each.watchlist), status: 'ready' });
            model = waiting.reduce(
              (next, change) => change(next),
              ids(each.watchlist),
            );
            waiting = [];
            loading = false;
          } else if (each.kind === 'error') {
            store.getState().setLibrary({ status: 'error' });
            model = null;
            waiting = [];
            loading = false;
          } else {
            const change = (current: LibraryIds) =>
              withMembership(current, 'watchlist', [each.seriesId], each.on);
            store.getState().updateLibraryIds(change);
            if (loading) {
              waiting.push(change);
            } else if (model) {
              model = change(model);
            }
          }
          const library = store.getState().library;
          expect(library.status === 'ready' ? library.ids : null).toEqual(
            model,
          );
        }
      }),
    );
  });
});

describe('hydration (marking-43)', () => {
  it('draws every show as its first seed in render did, and tells subscribers only after the render', async () => {
    await fc.assert(
      fc.asyncProperty(
        scenario,
        fc.array(fc.integer({ max: 50, min: 2 }), { maxLength: 4 }),
        async ({ first }, later) => {
          const store = createMarkingStore();
          let heard = 0;
          store.subscribe(() => {
            heard += 1;
          });
          store.seedInRender(first, 'first');
          // a render-time seed never reaches a mounted subscriber in render
          expect(heard).toBe(0);
          const asSeeded = store.getState().series[SHOW];
          for (const [index, fetchedAt] of later.entries()) {
            store.seedInRender(
              { ...first, fetchedAt, watched: [] },
              `later-${index}`,
            );
            store.getState().begin(SHOW, { codes: [], kind: 'skip' });
          }
          expect(store.getHydrationState().series[SHOW]).toBe(asSeeded);
          await Promise.resolve();
          expect(heard).toBeGreaterThan(0);
        },
      ),
      { numRuns: 50 },
    );
  });
});
