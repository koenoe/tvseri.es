import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  unstable_isUnrecognizedActionError: (error: unknown) =>
    error instanceof Error && error.name === 'UnrecognizedActionError',
}));

import fc from 'fast-check';

import { airedInSeason, airedRegularEpisodes, codeOf } from '../progress';
import { isStoppedHere } from '../stop';
import {
  flush,
  harness,
  SERIES,
  seededShow,
  seedOf,
} from '../testing/markingServer';
import type { SeasonInfo, SeriesSeed } from '../types';

const settle = async () => {
  for (let round = 0; round < 6; round += 1) {
    await flush();
  }
};

const sorted = (codes: Iterable<string>) => [...codes].sort();

/** Three aired seasons of four, every episode watched: "All of it" */
const SEASONS: ReadonlyArray<SeasonInfo> = [1, 2, 3].map((seasonNumber) => ({
  airedEpisodeCount: 4,
  episodeCount: 4,
  seasonNumber,
}));

const allOfIt = (): SeriesSeed => ({
  ...seedOf(SEASONS),
  watched: SEASONS.flatMap((season) =>
    [1, 2, 3, 4].map((episodeNumber) => ({
      episodeNumber,
      seasonNumber: season.seasonNumber,
      watchedAt: 1000,
    })),
  ),
});

describe('stopAt: Stopped after…, one write the server sequences', () => {
  // Owner decision 16 Dec: "All of it", then "Stopped after S2", then Undo
  // is All of it again, not a stop with seasons missing
  it('Undo of a stop after All of it puts every episode back and ends the stop', async () => {
    const t = harness(allOfIt());
    const before = sorted(t.server.watched.keys());

    t.commands.stopAt(SERIES, { episodeNumber: 4, seasonNumber: 2 }, 'Show');
    await settle();
    expect(sorted(t.server.watched.keys())).toEqual(
      before.filter((code) => !code.startsWith('S03')),
    );
    expect(isStoppedHere(t.store.getState(), SERIES)).toBe(true);
    expect(t.toasts.at(-1)?.title).toBe('Stopped Show at S02E04');

    t.toasts.at(-1)?.action?.onClick();
    await settle();
    expect(sorted(t.server.watched.keys())).toEqual(before);
    expect(t.server.prefs.paused).toBeNull();
    expect(isStoppedHere(t.store.getState(), SERIES)).toBe(false);
  });

  it('sends one request, never a mark or a pref of its own beside it', async () => {
    const t = harness(seedOf(SEASONS));
    t.commands.stopAt(SERIES, { episodeNumber: 2, seasonNumber: 1 }, 'Show');
    await settle();
    expect(t.calls).toEqual(['stopAt']);
  });

  // A stop on a stopped series: its marks must not end the stop it makes
  it('keeps a stopped series stopped when it stops it again elsewhere', async () => {
    const seed = seedOf(SEASONS);
    const t = harness({
      ...seed,
      status: {
        ...seed.status!,
        prefs: {
          ...seed.status!.prefs,
          paused: 'stop',
          stoppedAt: { at: 1, code: 'S01E01' },
        },
      },
      watched: [{ episodeNumber: 1, seasonNumber: 1, watchedAt: 1000 }],
    });
    t.commands.stopAt(SERIES, { episodeNumber: 3, seasonNumber: 2 }, 'Show');
    await settle();
    expect(isStoppedHere(t.store.getState(), SERIES)).toBe(true);
  });

  // Undo of a stop over a stop puts the old place back, and asks the API
  // to place it again from the marks it put back
  it('Undo of a stop over another stop stops it where it was', async () => {
    const seed = seedOf(SEASONS);
    const t = harness({
      ...seed,
      status: {
        ...seed.status!,
        prefs: {
          ...seed.status!.prefs,
          paused: 'stop',
          stoppedAt: { at: 1, code: 'S01E01' },
        },
      },
      watched: [{ episodeNumber: 1, seasonNumber: 1, watchedAt: 1000 }],
    });
    t.commands.stopAt(SERIES, { episodeNumber: 3, seasonNumber: 2 }, 'Show');
    await settle();
    t.toasts.at(-1)?.action?.onClick();
    await settle();
    const view = t.store.getState().series[SERIES]!.view;
    expect(sorted(t.server.watched.keys())).toEqual(['S01E01']);
    expect(isStoppedHere(t.store.getState(), SERIES)).toBe(true);
    expect(view.prefs?.stoppedAt).toEqual({ at: 1, code: 'S01E01' });
    expect(t.server.prefs.paused).toBe('stop');
    expect(t.calls.at(-1)).toBe('updateSeriesPrefs');
  });

  // The API ends a stop on a new watch of a regular episode
  it('is ended by a later mark of the viewer’s own', async () => {
    const t = harness(seedOf(SEASONS));
    t.commands.stopAt(SERIES, { episodeNumber: 2, seasonNumber: 1 }, 'Show');
    await settle();
    void t.commands.toggleEpisode(SERIES, {
      episodeNumber: 3,
      seasonNumber: 1,
    });
    await settle();
    expect(isStoppedHere(t.store.getState(), SERIES)).toBe(false);
  });

  it('stops at any episode, and its Undo puts back exactly the marks and the answer before', async () => {
    await fc.assert(
      fc.asyncProperty(
        seededShow.chain((seed) => {
          const aired = airedRegularEpisodes({
            seasons: seed.seasons,
          } as never);
          return fc.record({
            seed: fc.constant(seed),
            target:
              aired.length > 0 ? fc.constantFrom(...aired) : fc.constant(null),
          });
        }),
        async ({ seed, target }) => {
          if (!target) {
            return;
          }
          const t = harness(seed);
          const before = sorted(t.server.watched.keys());
          t.commands.stopAt(SERIES, target, 'Show');
          await settle();

          // history that ends at the target: nothing after it, every aired
          // episode up to it watched or skipped, and stopped
          const view = t.store.getState().series[SERIES]!.view;
          const later = (code: string) => {
            const [s, e] = code.slice(1).split('E').map(Number) as [
              number,
              number,
            ];
            return (
              s > 0 &&
              (s > target.seasonNumber ||
                (s === target.seasonNumber && e > target.episodeNumber))
            );
          };
          expect(sorted(t.server.watched.keys()).filter(later)).toEqual([]);
          for (const ref of airedRegularEpisodes(view)) {
            const code = codeOf(ref);
            if (!later(code)) {
              expect(
                t.server.watched.has(code) || t.server.skipped.has(code),
              ).toBe(true);
            }
          }
          expect(sorted(Object.keys(view.watched))).toEqual(
            sorted(t.server.watched.keys()),
          );
          expect(isStoppedHere(t.store.getState(), SERIES)).toBe(true);
          expect(
            airedInSeason(view, target.seasonNumber).length,
          ).toBeGreaterThan(0);

          t.toasts.at(-1)?.action?.onClick();
          await settle();
          expect(sorted(t.server.watched.keys())).toEqual(before);
          expect(t.server.prefs.paused).toBeNull();
          expect(isStoppedHere(t.store.getState(), SERIES)).toBe(false);
        },
      ),
      { numRuns: 60, seed: 20261216 },
    );
  });
});
