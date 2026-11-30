import { episodeCode, type UpNextItem } from '@tvseri.es/schemas';
import fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';

import {
  airedRegularEpisodes,
  codeOf,
  markedIn,
  seasonCountsOf,
} from './progress';
import { NOW, progressBase } from './testing/arbitraries';
import type { EpisodeRef, SeriesBase } from './types';
import { liveUpNext } from './upNext';

fc.configureGlobal({ numRuns: 300, seed: 20261130 });

/** The overview's item for an anchor episode, with per-episode minutes */
const itemFor = (
  anchor: EpisodeRef,
  runtimes: ReadonlyArray<number>,
  view?: SeriesBase,
): UpNextItem => {
  // the overview sends the anchor season's first number when it isn't 1
  const first = view?.seasons.find(
    (season) => season.seasonNumber === anchor.seasonNumber,
  )?.firstEpisodeNumber;
  return {
    ...(first !== undefined && first !== 1
      ? { firstEpisodeNumber: first }
      : {}),
    code: episodeCode(anchor),
    episode: anchor.episodeNumber,
    isLatest: false,
    lastWatchedAt: null,
    lastWatchedCode: null,
    nextSeasonTba: false,
    nextToAir: null,
    posterImage: '/p.jpg',
    runtime: null,
    season: anchor.seasonNumber,
    seasonFinale: false,
    seasonRuntimes: runtimes,
    seasonTotal: 0,
    seasonWatched: 0,
    seriesId: 7,
    slug: 'show',
    timeLeftMinutes: null,
    title: 'Show',
    toWatch: 0,
  };
};

const scenario = progressBase.chain((view) => {
  const aired = airedRegularEpisodes(view);
  const anchor =
    aired.length > 0
      ? fc.oneof(
          { arbitrary: fc.constantFrom(...aired), weight: 4 },
          // an anchor the store doesn't list among aired episodes
          fc.record({
            episodeNumber: fc.integer({ max: 30, min: 1 }),
            seasonNumber: fc.integer({ max: 4, min: 1 }),
          }),
        )
      : fc.record({
          episodeNumber: fc.integer({ max: 30, min: 1 }),
          seasonNumber: fc.integer({ max: 4, min: 1 }),
        });
  return fc.record({
    anchor,
    runtimes: fc.array(fc.integer({ max: 90, min: 1 }), {
      maxLength: 50,
      minLength: 50,
    }),
    view: fc.constant(view),
  });
});

describe('liveUpNext (marking-34)', () => {
  it('moves on from a marked anchor to the next open aired episode, with that season’s counts and time', () => {
    const now = vi.spyOn(Date, 'now');
    fc.assert(
      fc.property(scenario, ({ anchor, runtimes, view }) => {
        const item = itemFor(anchor, runtimes, view);
        expect(liveUpNext(item, undefined, NOW)).toBe(item);
        const isMarked = markedIn(view);
        const live = liveUpNext(item, view, NOW);
        if (!isMarked(item.code)) {
          // an unmarked anchor (Undo moves it back) is the server's item
          expect(live).toBe(item);
          return;
        }
        const aired = airedRegularEpisodes(view);
        const at = aired.findIndex((ref) => codeOf(ref) === item.code);
        const expected = aired
          .slice(at + 1)
          .find((ref) => !isMarked(codeOf(ref)));
        if (!expected) {
          expect(live).toBeNull();
          return;
        }
        expect(live).not.toBeNull();
        const next = live as UpNextItem;
        expect({
          episodeNumber: next.episode,
          seasonNumber: next.season,
        }).toEqual(expected);
        expect(isMarked(next.code)).toBe(false);
        // the newest aired episode is the latest
        expect(next.isLatest).toBe(codeOf(aired.at(-1)!) === next.code);
        const season = view.seasons.find(
          (s) => s.seasonNumber === next.season,
        )!;
        expect(next.firstEpisodeNumber).toBe(
          (season.firstEpisodeNumber ?? 1) === 1
            ? undefined
            : season.firstEpisodeNumber,
        );
        const counts = seasonCountsOf(view, next.season);
        expect(next.seasonDone).toBe(counts.done);
        expect(next.seasonWatched).toBe(counts.watched);
        expect(next.toWatch).toBe(counts.open);
        if (next.season === anchor.seasonNumber) {
          // each episode's own minutes summed, never one runtime times the count
          const left = aired.filter(
            (ref) => ref.seasonNumber === next.season && !isMarked(codeOf(ref)),
          );
          expect(next.timeLeftMinutes).toBe(
            left.reduce(
              (sum, ref) => sum + runtimes[ref.episodeNumber - 1]!,
              0,
            ),
          );
        } else {
          expect(next.timeLeftMinutes).toBeNull();
        }
        // pure: the page's clock, never its own
        expect(liveUpNext(item, view, NOW)).toEqual(next);
      }),
    );
    expect(now).not.toHaveBeenCalled();
  });

  it('moves back once Undo takes the anchor’s mark away', () => {
    fc.assert(
      fc.property(scenario, ({ anchor, runtimes, view }) => {
        const item = itemFor(anchor, runtimes);
        const code = item.code as keyof SeriesBase['watched'];
        const { [code]: _, ...watched } = view.watched;
        const undone: SeriesBase = {
          ...view,
          skipped: view.skipped.filter((each) => each !== code),
          watched,
        };
        expect(liveUpNext(item, undone, NOW)).toBe(item);
      }),
    );
  });
});
