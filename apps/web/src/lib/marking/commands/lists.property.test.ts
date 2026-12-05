import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  unstable_isUnrecognizedActionError: (error: unknown) =>
    error instanceof Error && error.name === 'UnrecognizedActionError',
}));

import type { LibraryIds } from '@tvseri.es/schemas';
import fc from 'fast-check';

import { withMembership } from '../state';
import {
  flush,
  harness,
  SERIES,
  seededShow,
  seedOf,
} from '../testing/markingServer';

fc.configureGlobal({ numRuns: 100, seed: 20261130 });

describe('the watchlist and the library ids (marking-27, marking-28)', () => {
  const IDS: LibraryIds = {
    favorites: [11],
    inProgress: [12],
    watched: [13],
    watchlist: [14],
  };

  it('refuses to add a started show to the watchlist', async () => {
    await fc.assert(
      fc.asyncProperty(seededShow, async (seed) => {
        const t = harness(seed, ['ok'], IDS);
        const view = t.store.getState().series[SERIES]!.view;
        t.commands.toggleList(SERIES, 'watchlist');
        await flush();
        const started = Object.keys(view.watched).some(
          (code) => !code.startsWith('S00'),
        );
        expect(t.calls.includes('setInList')).toBe(!started);
      }),
      { numRuns: 60 },
    );
  });

  it('a refused toggle takes back only its own show, never another show’s change', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom('favorites' as const, 'watchlist' as const),
        fc.constantFrom(11, 12, 13, 14, 15),
        fc.boolean(),
        async (list, other, on) => {
          // the show has nothing watched, so the watchlist takes it
          const t = harness(
            seedOf([
              { airedEpisodeCount: 2, episodeCount: 2, seasonNumber: 1 },
            ]),
            ['failed'],
            IDS,
          );
          t.commands.toggleList(SERIES, list);
          // another show changes while the request is out
          t.store
            .getState()
            .updateLibraryIds((ids) => withMembership(ids, list, [other], on));
          await flush();
          const library = t.store.getState().library;
          expect(library).toEqual({
            ids: withMembership(IDS, list, [other], on),
            status: 'ready',
          });
        },
      ),
      { numRuns: 40 },
    );
  });
});
