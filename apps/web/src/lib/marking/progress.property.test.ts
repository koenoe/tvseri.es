import { episodeCode } from '@tvseri.es/schemas';
import { hasAiredAt } from '@tvseri.es/utils';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { liveControlState, NEW_TO_YOU } from './controlState';
import {
  airedInSeason,
  airedRegularEpisodes,
  hasEpisodeAired,
  isStarted,
  lastAiredIn,
  openBefore,
  openEpisodes,
  openInSeason,
  seasonCountsOf,
  seriesProgress,
  toPercentage,
  upToPlan,
} from './progress';
import { progressBase } from './testing/arbitraries';
import type { EpisodeCode, EpisodeRef, SeriesBase } from './types';

fc.configureGlobal({ numRuns: 300, seed: 20261130 });

const code = (ref: EpisodeRef) => episodeCode(ref) as EpisodeCode;

/** Watched (any record) or skipped: never written by a scope mark */
const marked = (view: SeriesBase, ref: EpisodeRef) =>
  Boolean(view.watched[code(ref)]) || view.skipped.includes(code(ref));

describe('toPercentage (marking-36)', () => {
  it('is 0 only for nothing, 100 only for everything, else at least 1 and rounded down', () => {
    fc.assert(
      fc.property(
        fc.integer({ max: 5000, min: -5 }),
        fc.integer({ max: 5000, min: -5 }),
        (value, total) => {
          const percent = toPercentage(value, total);
          expect(Number.isInteger(percent)).toBe(true);
          expect(percent).toBeGreaterThanOrEqual(0);
          expect(percent).toBeLessThanOrEqual(100);
          expect(percent === 0).toBe(value <= 0 || total <= 0);
          if (value > 0 && total > 0) {
            expect(percent === 100).toBe(value >= total);
          }
          if (value > 0 && value < total) {
            // whole shares are exact: 57 of 100 is 57, not 56
            // rounded down (never up), lifted to 1 for a sliver
            expect(percent === 1 || percent * total <= value * 100).toBe(true);
            expect((percent + 1) * total > value * 100).toBe(true);
          }
          if (total > 0 && value >= 0) {
            expect(toPercentage(value + 1, total)).toBeGreaterThanOrEqual(
              percent,
            );
          }
        },
      ),
    );
  });
});

describe('toPercentage on whole shares (marking-36)', () => {
  it('prints a whole share exactly: 57 of 100 is 57%', () => {
    fc.assert(
      fc.property(
        fc.integer({ max: 99, min: 1 }),
        fc.integer({ max: 50, min: 1 }),
        (share, scale) => {
          expect(toPercentage(share * scale, 100 * scale)).toBe(share);
        },
      ),
    );
  });
});

describe('what a mark writes leaves skips skipped (marking-11)', () => {
  it('open episodes, a season’s open ones and Up to mark only aired episodes with no mark', () => {
    const scenario = progressBase.chain((view) =>
      fc.tuple(
        fc.constant(view),
        fc.record({
          episodeNumber: fc.integer({ max: 30, min: 0 }),
          seasonNumber: fc.integer({ max: 4, min: 0 }),
        }),
      ),
    );
    fc.assert(
      fc.property(scenario, ([view, target]) => {
        const aired = new Set(airedRegularEpisodes(view).map(code));
        for (const ref of openEpisodes(view)) {
          expect(aired.has(code(ref))).toBe(true);
          expect(marked(view, ref)).toBe(false);
        }
        for (const season of view.seasons) {
          const inSeason = new Set(
            airedInSeason(view, season.seasonNumber).map(code),
          );
          for (const ref of openInSeason(view, season.seasonNumber)) {
            expect(inSeason.has(code(ref))).toBe(true);
            expect(marked(view, ref)).toBe(false);
          }
        }
        const plan = upToPlan(view, target);
        for (const ref of plan.mark) {
          expect(aired.has(code(ref))).toBe(true);
          expect(marked(view, ref)).toBe(false);
        }
        for (const ref of plan.unmark) {
          expect(view.watched[code(ref)]).toBeDefined();
          expect(ref.seasonNumber).toBe(target.seasonNumber);
          expect(ref.episodeNumber).toBeGreaterThan(target.episodeNumber);
        }
        for (const ref of openBefore(view, target)) {
          expect(marked(view, ref)).toBe(false);
          expect(ref.seasonNumber).toBe(target.seasonNumber);
          expect(ref.episodeNumber).toBeLessThan(target.episodeNumber);
        }
      }),
    );
  });
});

describe('the show page’s counts (marking-23, marking-24)', () => {
  it('left, to watch and per-season counts agree, and a record off the aired episodes never counts', () => {
    fc.assert(
      fc.property(progressBase, (view) => {
        const progress = seriesProgress(view);
        const aired = airedRegularEpisodes(view);
        expect(progress.aired).toBe(aired.length);
        expect(progress.left).toBe(openEpisodes(view).length);
        expect(progress.toWatch).toBe(progress.aired - progress.watched);
        expect(progress.done).toBe(progress.aired - progress.left);
        expect(progress.watched).toBe(
          aired.filter((ref) => view.watched[code(ref)]).length,
        );
        for (const season of view.seasons.filter((s) => s.seasonNumber > 0)) {
          const counts = seasonCountsOf(view, season.seasonNumber);
          const inSeason = airedInSeason(view, season.seasonNumber);
          expect(counts.watched).toBe(
            inSeason.filter((ref) => view.watched[code(ref)]).length,
          );
          // numbered on: the season runs first..first+aired-1, nothing below
          expect(lastAiredIn(view, season.seasonNumber)).toBe(
            (season.firstEpisodeNumber ?? 1) + season.airedEpisodeCount - 1,
          );
          expect(inSeason.map((ref) => ref.episodeNumber)).toEqual(
            Array.from(
              { length: season.airedEpisodeCount },
              (_, i) => (season.firstEpisodeNumber ?? 1) + i,
            ),
          );
        }
      }),
    );
  });

  it('a control reads a show as started once any regular episode is watched, aired or not', () => {
    fc.assert(
      fc.property(progressBase, (view) => {
        const state = liveControlState(NEW_TO_YOU, view, null, view.seriesId);
        expect(['new', 'watchlist'].includes(state.kind)).toBe(
          !isStarted(view),
        );
      }),
    );
  });
});

const DAY = 86_400_000;

describe('hasEpisodeAired (marking-22)', () => {
  it('is aired by the season’s count or from the start of its UTC air day', () => {
    fc.assert(
      fc.property(
        fc.integer({ max: 40, min: 1 }),
        fc.integer({ max: 40, min: 0 }),
        fc.integer({ max: 20_000, min: 10_000 }),
        fc.integer({ max: 3 * DAY, min: -3 * DAY }),
        (episodeNumber, lastAired, airDay, offset) => {
          const airDate = new Date(airDay * DAY).toISOString().slice(0, 10);
          const now = airDay * DAY + offset;
          const episode = { airDate, episodeNumber, hasAired: false };
          expect(hasEpisodeAired(episode, lastAired, now)).toBe(
            episodeNumber <= lastAired || offset >= 0,
          );
          expect(hasAiredAt(airDate, now)).toBe(offset >= 0);
        },
      ),
    );
  });
});
