import type { LibraryIds, LibraryList } from '@tvseri.es/schemas';
import { listStateOf, showProgress } from '@tvseri.es/utils';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { isStarted } from './progress';
import {
  applyOp,
  applyPending,
  libraryAfter,
  recordOf,
  restoreOps,
  withMembership,
} from './state';
import {
  base,
  codeIn,
  NOW,
  progressBase,
  record,
  watchedAt,
} from './testing/arbitraries';
import type { EpisodeCode, MarkingOp, SeriesBase } from './types';

fc.configureGlobal({ numRuns: 300, seed: 20261130 });

/** A show's base and an op on codes in and around its seasons */
const withOp = (
  options: Readonly<{ consistent?: boolean }> = {},
): fc.Arbitrary<readonly [SeriesBase, MarkingOp]> =>
  base(options).chain((show) => {
    const codes = fc.uniqueArray(codeIn(show.seasons), { maxLength: 5 });
    const op: fc.Arbitrary<MarkingOp> = fc.oneof(
      fc
        .dictionary(codeIn(show.seasons), record, { maxKeys: 4 })
        .map((records) => ({ kind: 'mark' as const, records })),
      fc.record({
        codes,
        kind: fc.constantFrom(
          'unmark' as const,
          'skip' as const,
          'unskip' as const,
        ),
      }),
      fc.record({
        kind: fc.constant('list' as const),
        list: fc.constantFrom('favorites' as const, 'watchlist' as const),
        value: fc.boolean(),
      }),
      fc.record({
        kind: fc.constant('prefs' as const),
        patch: fc.record(
          {
            firstTrackingAnsweredAt: fc.option(watchedAt, { nil: null }),
            neverAskBefore: fc.boolean(),
          },
          { requiredKeys: [] },
        ),
      }),
    );
    return fc.tuple(fc.constant(show), op);
  });

const isSortedUnique = (codes: ReadonlyArray<string>) =>
  codes.every((code, index) => index === 0 || codes[index - 1]! < code);

describe('applyOp (marking-3)', () => {
  it('mark, unmark, skip and unskip do what they say and nothing else', () => {
    fc.assert(
      fc.property(withOp(), ([show, op]) => {
        const next = applyOp(show, op);
        expect(isSortedUnique(next.skipped)).toBe(true);
        expect(next.seasons).toBe(show.seasons);
        switch (op.kind) {
          case 'mark':
            for (const code of Object.keys(op.records)) {
              expect(next.watched[code as EpisodeCode]).toBe(
                op.records[code as EpisodeCode],
              );
              expect(next.skipped).not.toContain(code);
            }
            break;
          case 'unmark':
            for (const code of Object.keys(show.watched)) {
              expect(next.watched[code as EpisodeCode]).toBe(
                op.codes.includes(code as EpisodeCode)
                  ? undefined
                  : show.watched[code as EpisodeCode],
              );
            }
            expect(next.skipped).toEqual(show.skipped);
            break;
          case 'skip':
          case 'unskip':
            expect(next.watched).toEqual(show.watched);
            break;
          case 'list':
          case 'prefs':
            expect({ ...next, prefs: null, status: null }).toEqual({
              ...show,
              prefs: null,
              status: null,
            });
            break;
        }
      }),
    );
  });

  it('applying any op twice is applying it once', () => {
    fc.assert(
      fc.property(withOp(), ([show, op]) => {
        const once = applyOp(show, op);
        expect(applyOp(once, op)).toEqual(once);
      }),
    );
  });
});

describe('restoreOps (marking-4)', () => {
  it('puts the codes back exactly as they were and leaves every other code as it is', () => {
    // the ops work on the prior's own codes (a re-date, an unmark, a skip of
    // a watched one) as well as others, and Undo touches mostly those
    const scenario = base({ consistent: true }).chain((prior) => {
      const known = [
        ...new Set([...Object.keys(prior.watched), ...prior.skipped]),
      ] as EpisodeCode[];
      const code =
        known.length > 0
          ? fc.oneof(fc.constantFrom(...known), codeIn(prior.seasons))
          : codeIn(prior.seasons);
      const op: fc.Arbitrary<MarkingOp> = fc.oneof(
        fc
          .dictionary(code, record, { maxKeys: 3 })
          .map((records) => ({ kind: 'mark' as const, records })),
        fc.record({
          codes: fc.uniqueArray(code, { maxLength: 4 }),
          kind: fc.constantFrom(
            'unmark' as const,
            'skip' as const,
            'unskip' as const,
          ),
        }),
      );
      return fc.tuple(
        fc.constant(prior),
        fc.array(op, { maxLength: 4 }),
        fc.uniqueArray(code, { maxLength: 6 }),
      );
    });
    // Undo had a record to put back (a re-dated or unmarked episode)
    let remarked = 0;
    fc.assert(
      fc.property(scenario, ([prior, ops, codes]) => {
        const current = ops.reduce(applyOp, prior);
        if (
          codes.some(
            (code) =>
              prior.watched[code] &&
              current.watched[code] !== prior.watched[code],
          )
        ) {
          remarked += 1;
        }
        const restored = restoreOps(prior, current, codes).reduce(
          applyOp,
          current,
        );
        const touched = new Set<string>(codes);
        const all = new Set([
          ...Object.keys(prior.watched),
          ...Object.keys(current.watched),
          ...prior.skipped,
          ...current.skipped,
        ]);
        for (const code of all) {
          const from = touched.has(code) ? prior : current;
          expect(restored.watched[code as EpisodeCode]).toEqual(
            from.watched[code as EpisodeCode],
          );
          expect(restored.skipped.includes(code as EpisodeCode)).toBe(
            from.skipped.includes(code as EpisodeCode),
          );
        }
      }),
    );
    expect(remarked).toBeGreaterThan(20);
  });

  it('sends nothing for codes already as they were', () => {
    fc.assert(
      fc.property(base({ consistent: true }), (prior) => {
        const codes = [
          ...Object.keys(prior.watched),
          ...prior.skipped,
        ] as EpisodeCode[];
        expect(restoreOps(prior, prior, codes)).toEqual([]);
      }),
    );
  });
});

describe('applyPending (marking-5, marking-27)', () => {
  it('is the ops folded in order, with a started show drawn off the watchlist', () => {
    fc.assert(
      fc.property(
        base(),
        fc.array(
          withOp().map(([, op]) => op),
          { maxLength: 5 },
        ),
        (show, ops) => {
          const folded = ops.reduce(applyOp, show);
          const view = applyPending(
            show,
            ops.map((op, id) => ({ id, op })),
          );
          expect({ ...view, status: null }).toEqual({
            ...folded,
            status: null,
          });
          expect(view.status?.isFavorited).toBe(folded.status?.isFavorited);
          expect(view.status?.isWatchlisted).toBe(
            folded.status?.isWatchlisted === true && !isStarted(folded),
          );
        },
      ),
    );
  });
});

describe('recordOf (marking-16)', () => {
  it('a new date keeps where the record came from; a first mark has no source', () => {
    const when = fc.oneof(
      fc.constant({ kind: 'now' as const }),
      fc.constant({ kind: 'unknown' as const }),
      fc.record({ kind: fc.constant('date' as const), watchedAt }),
      fc.record({
        kind: fc.constant('release' as const),
        tzOffsetMinutes: fc.integer({ max: 840, min: -840 }),
      }),
    );
    fc.assert(
      fc.property(
        when,
        fc.option(record, { nil: undefined }),
        (choice, prior) => {
          const next = recordOf(choice, NOW, prior);
          if (choice.kind === 'release') {
            // the server knows the air date: until it answers, what's there
            expect(next).toEqual(prior ?? { runtime: 0, watchedAt: NOW });
            return;
          }
          expect(next).toEqual({
            runtime: prior?.runtime ?? 0,
            ...(prior?.source ? { source: prior.source } : {}),
            ...(choice.kind === 'unknown' ? { dateUnknown: true } : {}),
            watchedAt: choice.kind === 'date' ? choice.watchedAt : NOW,
          });
        },
      ),
    );
  });
});

const LISTS: ReadonlyArray<LibraryList> = [
  'favorites',
  'inProgress',
  'watched',
  'watchlist',
];

const ids: fc.Arbitrary<LibraryIds> = fc
  .tuple(
    ...LISTS.map(() =>
      fc.uniqueArray(fc.integer({ max: 12, min: 1 }), { maxLength: 6 }),
    ),
  )
  .map(([favorites, inProgress, watched, watchlist]) => ({
    favorites: [...favorites!].sort((a, b) => a - b),
    inProgress: [...inProgress!].sort((a, b) => a - b),
    watched: [...watched!].sort((a, b) => a - b),
    watchlist: [...watchlist!].sort((a, b) => a - b),
  }));

describe('withMembership (marking-26)', () => {
  it('keeps ids ascending and unique, is idempotent, and is the same object when nothing changes', () => {
    fc.assert(
      fc.property(
        ids,
        fc.constantFrom(...LISTS),
        fc.array(fc.integer({ max: 14, min: 1 }), { maxLength: 4 }),
        fc.boolean(),
        (start, list, seriesIds, on) => {
          const next = withMembership(start, list, seriesIds, on);
          expect(
            next[list].every((id, i) => i === 0 || next[list][i - 1]! < id),
          ).toBe(true);
          for (const id of seriesIds) {
            expect(next[list].includes(id)).toBe(on);
          }
          for (const other of LISTS.filter((each) => each !== list)) {
            expect(next[other]).toBe(start[other]);
          }
          expect(withMembership(next, list, seriesIds, on)).toBe(next);
          const unchanged = seriesIds.every(
            (id) => start[list].includes(id) === on,
          );
          expect(next === start).toBe(unchanged);
        },
      ),
    );
  });
});

describe('libraryAfter (marking-26)', () => {
  it("places the show by the API's list rule, favourites and watchlist by its status", () => {
    fc.assert(
      fc.property(ids, fc.oneof(base(), progressBase), (start, show) => {
        const SHOW = 7;
        const next = libraryAfter(start, SHOW, show);
        const progress = showProgress({
          seasons: show.seasons.map((season) => ({
            airedCount: season.airedEpisodeCount,
            firstEpisodeNumber: season.firstEpisodeNumber,
            seasonNumber: season.seasonNumber,
          })),
          skipped: show.skipped,
          watched: Object.keys(show.watched),
        });
        const state = listStateOf(progress);
        if (progress.started && progress.aired.length === 0) {
          // can't be placed: the API leaves its lists as they are
          expect(next.inProgress.includes(SHOW)).toBe(
            start.inProgress.includes(SHOW),
          );
          expect(next.watched.includes(SHOW)).toBe(
            start.watched.includes(SHOW),
          );
        } else {
          expect(next.inProgress.includes(SHOW)).toBe(state === 'in_progress');
          expect(next.watched.includes(SHOW)).toBe(state === 'watched');
          // Up to date: the part of watched still running
          expect(next.upToDate?.includes(SHOW) ?? false).toBe(
            state === 'watched' && !show.over,
          );
        }
        expect(next.favorites.includes(SHOW)).toBe(
          show.status?.isFavorited === true,
        );
        expect(next.watchlist.includes(SHOW)).toBe(
          show.status?.isWatchlisted === true,
        );
      }),
    );
  });
});
