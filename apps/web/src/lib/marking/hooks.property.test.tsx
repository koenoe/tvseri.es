// @vitest-environment jsdom

import { act, cleanup, renderHook } from '@testing-library/react';
import type { UpNextItem } from '@tvseri.es/schemas';
import fc from 'fast-check';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { useLiveUpNext } from './hooks';
import MarkingProvider, { useMarkingStoreApi } from './MarkingProvider';
import { liveUpNext } from './upNext';

fc.configureGlobal({ numRuns: 25, seed: 20261130 });

const wrapper = ({ children }: Readonly<{ children: ReactNode }>) => (
  <MarkingProvider>{children}</MarkingProvider>
);

const NOW = Date.UTC(2026, 10, 12);

const item: UpNextItem = {
  code: 'S01E01',
  episode: 1,
  isLatest: false,
  lastWatchedAt: null,
  lastWatchedCode: null,
  nextSeasonTba: false,
  // the finale airs two days before the page's clock: a season finale by
  // the page's clock, not by a clock read elsewhere
  nextToAir: { airDate: '2026-11-10', episode: 8, season: 1 },
  posterImage: '/p.jpg',
  runtime: 40,
  season: 1,
  seasonFinale: false,
  seasonRuntimes: Array.from({ length: 8 }, () => 40),
  seasonTotal: 8,
  seasonWatched: 0,
  seriesId: 7,
  slug: 'show',
  timeLeftMinutes: 320,
  title: 'Show',
  toWatch: 8,
};

describe('useLiveUpNext (marking-34)', () => {
  it('follows every mark through the store with the page’s clock, never its own', () => {
    const marks = fc.oneof(
      fc.constant([1, 2, 3, 4, 5, 6, 7]),
      fc.array(fc.integer({ max: 8, min: 1 }), { maxLength: 7 }),
    );
    fc.assert(
      fc.property(marks, (episodes) => {
        // any clock read of its own would be 2000, not the page's
        const now = vi.spyOn(Date, 'now').mockReturnValue(Date.UTC(2000, 0, 1));
        const { result } = renderHook(
          () => ({
            live: useLiveUpNext([item], NOW),
            store: useMarkingStoreApi(),
          }),
          { wrapper },
        );
        const { store } = result.current;
        act(() => {
          store.getState().seed(
            {
              fetchedAt: 1,
              seasons: [
                { airedEpisodeCount: 8, episodeCount: 8, seasonNumber: 1 },
              ],
              seriesId: 7,
              watched: [],
            },
            'seed',
          );
        });
        for (const episode of episodes) {
          act(() => {
            store.getState().begin(7, {
              kind: 'mark',
              records: {
                [`S01E0${episode}`]: { runtime: 40, watchedAt: 1000 },
              },
            });
          });
          const view = store.getState().series[7]!.view;
          const expected = liveUpNext(item, view, NOW);
          expect(result.current.live).toEqual(expected ? [expected] : []);
        }
        now.mockRestore();
        cleanup();
      }),
    );
  });
});
