import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  unstable_isUnrecognizedActionError: (error: unknown) =>
    error instanceof Error && error.name === 'UnrecognizedActionError',
}));

import type { EpisodeCode } from '@tvseri.es/schemas';
import fc from 'fast-check';
import {
  airedInSeason,
  airedRegularEpisodes,
  codeOf,
  parseCode,
} from '../progress';
import { NOW } from '../testing/arbitraries';
import {
  flush,
  harness,
  type Outcome,
  SERIES,
  seededShow,
  seedOf,
} from '../testing/markingServer';

fc.configureGlobal({ numRuns: 100, seed: 20261130 });

describe('the eye of a season or the show (marking-25)', () => {
  it('unmarks only a done scope it knows aired episodes for, keeps specials, and leaves an all-skipped one alone', async () => {
    await fc.assert(
      fc.asyncProperty(
        seededShow,
        fc.option(fc.integer({ max: 4, min: 0 }), { nil: undefined }),
        async (seed, seasonNumber) => {
          const t = harness(seed);
          const prior = t.store.getState().series[SERIES]!.view;
          const aired =
            seasonNumber === undefined
              ? airedRegularEpisodes(prior)
              : airedInSeason(prior, seasonNumber);
          // the show's Finished rule: any watch in the scope counts (aired or
          // not, specials aside for the whole show), as `started` does
          const watched = Object.keys(prior.watched).filter((code) => {
            const ref = parseCode(code)!;
            return seasonNumber === undefined
              ? ref.seasonNumber > 0
              : ref.seasonNumber === seasonNumber;
          });
          const open = aired.filter(
            (ref) =>
              !prior.watched[codeOf(ref)] &&
              !prior.skipped.includes(codeOf(ref)),
          );
          await t.commands.toggleScope(SERIES, seasonNumber);
          await flush();
          const unmarked = t.calls.includes('unmarkScope');
          // only a scope with aired episodes, one watched and none open
          expect(unmarked).toBe(
            aired.length > 0 && watched.length > 0 && open.length === 0,
          );
          if (
            aired.length === 0 ||
            (watched.length === 0 && open.length === 0)
          ) {
            // nothing known aired, or all skipped: no write at all
            expect(t.calls).toEqual([]);
          }
          if (unmarked && seasonNumber === undefined) {
            const view = t.store.getState().series[SERIES]!.view;
            for (const code of Object.keys(prior.watched)) {
              expect(Boolean(view.watched[code as EpisodeCode])).toBe(
                code.startsWith('S00'),
              );
            }
          }
        },
      ),
      { numRuns: 100 },
    );
  });
});

describe('Finished it all (marking-10)', () => {
  it('keeps the saved answer when the mark fails: two writes, two runs', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom<Outcome>('failed', 'throws', 'outdated'),
        async (markEnds) => {
          const seed = seedOf([
            { airedEpisodeCount: 3, episodeCount: 3, seasonNumber: 1 },
          ]);
          // the answer saves (ok), the scope mark ends badly
          const t = harness(seed, ['ok', markEnds]);
          t.commands.answerFirstTracking(SERIES, 'finished');
          await flush();
          await flush();
          const entry = t.store.getState().series[SERIES]!;
          expect(entry.pending).toEqual([]);
          expect(entry.base.prefs?.firstTrackingAnsweredAt).toBe(NOW);
          expect(entry.base.watched).toEqual({});
        },
      ),
      { numRuns: 6 },
    );
  });
});

describe('a scope unmark after a write that failed meanwhile (marking-8)', () => {
  it('takes the scope as the API had it, not as the view drew it at the press', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ max: 5, min: 2 }),
        fc.option(fc.constant(1), { nil: undefined }),
        fc.constantFrom<Outcome>('failed', 'throws', 'outdated'),
        async (aired, seasonNumber, skipEnds) => {
          const seed = seedOf([
            { airedEpisodeCount: aired, episodeCount: aired, seasonNumber: 1 },
          ]);
          const t = harness(
            {
              ...seed,
              watched: Array.from({ length: aired }, (_, index) => ({
                episodeNumber: index + 1,
                seasonNumber: 1,
                watchedAt: 1000,
              })),
            },
            // the skip's unmark ends badly, the scope unmark saves
            [skipEnds, 'ok'],
          );
          // Skipped on a watched episode: unmark, then skip
          t.commands.setWhen(
            SERIES,
            [{ episodeNumber: 1, seasonNumber: 1 }],
            { kind: 'skip' },
            'E1',
          );
          // the view drew E1 skipped, the rest watched: the eye unmarks
          void t.commands.toggleScope(SERIES, seasonNumber);
          await flush();
          await flush();
          expect(t.calls).toEqual(['unmarkEpisodes', 'unmarkScope']);
          expect(t.server.watched.size).toBe(0);
          expect(t.store.getState().series[SERIES]!.base.watched).toEqual({});
        },
      ),
      { numRuns: 12 },
    );
  });
});
