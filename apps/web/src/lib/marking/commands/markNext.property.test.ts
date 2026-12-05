import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  unstable_isUnrecognizedActionError: (error: unknown) =>
    error instanceof Error && error.name === 'UnrecognizedActionError',
}));

import type { LibraryIds } from '@tvseri.es/schemas';
import fc from 'fast-check';
import { viewerTimeZone } from '@/lib/format/viewerZone';

import { libraryAfter } from '../state';
import { createMarkingStore } from '../store';
import { NOW } from '../testing/arbitraries';
import type { SeriesSeed } from '../types';
import { createMarkingCommands } from './index';

fc.configureGlobal({ numRuns: 100, seed: 20261130 });

describe('Mark next on a show the store has not seeded (marking-26)', () => {
  const OTHER = 990_003;
  const ids: LibraryIds = {
    favorites: [],
    inProgress: [],
    watched: [],
    watchlist: [OTHER],
  };

  it('places the show as its seeded view says, Finished when that mark was the last', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ max: 8, min: 1 }),
        fc.integer({ max: 8, min: 0 }),
        async (aired, before) => {
          const watchedBefore = Math.min(before, aired - 1);
          const episode = { episodeNumber: watchedBefore + 1, seasonNumber: 1 };
          const seed: SeriesSeed = {
            fetchedAt: NOW,
            over: false,
            seasons: [
              {
                airedEpisodeCount: aired,
                episodeCount: aired,
                seasonNumber: 1,
              },
            ],
            seriesId: OTHER,
            status: {
              isFavorited: false,
              isWatchlisted: true,
              prefs: {
                firstTrackingAnsweredAt: null,
                neverAskBefore: false,
                skipped: [],
              },
            },
            // the show after the write: the ones before and Next up
            watched: Array.from({ length: watchedBefore + 1 }, (_, index) => ({
              episodeNumber: index + 1,
              seasonNumber: 1,
              watchedAt: 1000,
            })),
          };
          const store = createMarkingStore();
          store.getState().setLibrary({ ids, status: 'ready' });
          const commands = createMarkingCommands({
            actions: {
              markNextEpisode: () =>
                Promise.resolve({
                  data: { episode, seed, watched: [] },
                  ok: true,
                }),
            } as never,
            isSignedIn: () => true,
            now: () => NOW,
            promptSignIn: () => {},
            store,
            timeZone: viewerTimeZone,
            toast: () => {},
          });
          await commands.markNext(OTHER);
          const view = store.getState().series[OTHER]!.view;
          const library = store.getState().library;
          expect(library).toEqual({
            ids: libraryAfter(ids, OTHER, view),
            status: 'ready',
          });
          const finished = watchedBefore + 1 === aired;
          expect(library).toMatchObject({
            ids: {
              inProgress: finished ? [] : [OTHER],
              watched: finished ? [OTHER] : [],
              watchlist: [],
            },
          });
        },
      ),
      { numRuns: 40 },
    );
  });
});
