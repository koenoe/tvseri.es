import type { EpisodeCode, EpisodeRef } from '@tvseri.es/schemas';
import { episodeCode, parseEpisodeCode } from '@tvseri.es/schemas';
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
  nextEpisode,
  openBefore,
  openEpisodes,
  openInSeason,
  progressOf,
  seriesProgress,
  toPercentage,
  upToPlan,
} from './progress';
import { applyOp } from './state';
import { NOW, progressBase } from './testing/arbitraries';
import type { SeriesBase } from './types';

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

/** A season's aired episodes from its info alone: first..first+aired-1 */
const airedOf = (season: SeriesBase['seasons'][number]): EpisodeRef[] =>
  Array.from({ length: season.airedEpisodeCount }, (_, index) => ({
    episodeNumber: (season.firstEpisodeNumber ?? 1) + index,
    seasonNumber: season.seasonNumber,
  }));

describe('what a mark writes leaves skips skipped (marking-11)', () => {
  it('open episodes, a season’s open ones and Up to are exactly the aired episodes with no mark', () => {
    const scenario = progressBase.chain((view) => {
      const aired = view.seasons.flatMap(airedOf);
      const target = fc.record({
        episodeNumber: fc.integer({ max: 30, min: 0 }),
        seasonNumber: fc.integer({ max: 4, min: 0 }),
      });
      return fc.tuple(
        fc.constant(view),
        aired.length > 0 ? fc.oneof(fc.constantFrom(...aired), target) : target,
      );
    });
    fc.assert(
      fc.property(scenario, ([view, target]) => {
        const open = (refs: ReadonlyArray<EpisodeRef>) =>
          refs.filter((ref) => !marked(view, ref));
        const regular = view.seasons
          .filter((season) => season.seasonNumber > 0)
          .sort((a, b) => a.seasonNumber - b.seasonNumber)
          .flatMap(airedOf);
        expect(openEpisodes(view)).toEqual(open(regular));
        for (const season of view.seasons) {
          expect(openInSeason(view, season.seasonNumber)).toEqual(
            open(airedOf(season)),
          );
        }
        const targetSeason = view.seasons.find(
          (season) => season.seasonNumber === target.seasonNumber,
        );
        expect(openBefore(view, target)).toEqual(
          targetSeason && target.seasonNumber > 0
            ? open(
                airedOf(targetSeason).filter(
                  (ref) => ref.episodeNumber < target.episodeNumber,
                ),
              )
            : [],
        );
        // Up to marks every open aired episode up to the target (none when
        // it isn't an aired episode) and unmarks the watched ones after it
        // in its season
        const at = regular.findIndex((ref) => code(ref) === code(target));
        const plan = upToPlan(view, target);
        expect(plan.mark).toEqual(open(regular.slice(0, at + 1)));
        expect(plan.unmark.map(code)).toEqual(
          Object.keys(view.watched)
            .map((each) => parseEpisodeCode(each)!)
            .filter(
              (ref) =>
                ref.seasonNumber === target.seasonNumber &&
                ref.episodeNumber > target.episodeNumber,
            )
            .sort((a, b) => a.episodeNumber - b.episodeNumber)
            .map(code),
        );
      }),
    );
  });
});

describe('Up to (marking-49)', () => {
  it('leaves everything up to the target done and nothing after it in its season watched; the same target again changes nothing', () => {
    const scenario = progressBase.chain((view) => {
      const aired = airedRegularEpisodes(view);
      return fc.tuple(
        fc.constant(view),
        aired.length > 0
          ? fc.constantFrom(...aired)
          : fc.constant({ episodeNumber: 1, seasonNumber: 1 }),
      );
    });
    fc.assert(
      fc.property(scenario, ([view, target]) => {
        const plan = upToPlan(view, target);
        const record = {
          dateUnknown: true,
          runtime: 0,
          watchedAt: NOW,
        } as const;
        const after = applyOp(
          applyOp(view, {
            kind: 'mark',
            records: Object.fromEntries(
              plan.mark.map((ref) => [code(ref), record]),
            ),
          }),
          { codes: plan.unmark.map(code), kind: 'unmark' },
        );
        expect(upToPlan(after, target)).toEqual({ mark: [], unmark: [] });
        // Everything aired up to the target is done, nothing after it in its
        // season is watched, and Next up is past it
        const aired = airedRegularEpisodes(after);
        const at = aired.findIndex((ref) => code(ref) === code(target));
        for (const ref of aired.slice(0, at + 1)) {
          expect(marked(after, ref)).toBe(true);
        }
        for (const each of Object.keys(after.watched)) {
          const ref = parseEpisodeCode(each)!;
          expect(
            ref.seasonNumber === target.seasonNumber &&
              ref.episodeNumber > target.episodeNumber,
          ).toBe(false);
        }
        const next = nextEpisode(after);
        if (next) {
          expect(
            aired.findIndex((ref) => code(ref) === code(next)),
          ).toBeGreaterThan(at);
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
          const counts = progressOf(view).seasons.find(
            (each) => each.seasonNumber === season.seasonNumber,
          );
          const inSeason = airedInSeason(view, season.seasonNumber);
          expect(counts?.watched).toBe(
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
        // nothing aired: the API can't place it, the streamed state stays
        const placeable = seriesProgress(view).aired > 0;
        expect(['new', 'watchlist'].includes(state.kind)).toBe(
          !(isStarted(view) && placeable),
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
