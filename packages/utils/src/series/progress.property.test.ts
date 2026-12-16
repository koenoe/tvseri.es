import { episodeCode } from '@tvseri.es/schemas';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { allOutOf, hasAiredAt } from './aired';

const isAllOut = (...args: Parameters<typeof allOutOf>) =>
  allOutOf(...args) !== null;

import { episodeNumbersOf, firstEpisodeOf } from './episodeNumbers';
import { lastWatchOf } from './lastWatch';
import { isDone, listStateOf, seasonCounts, showProgress } from './progress';

fc.configureGlobal({ numRuns: 300, seed: 20261130 });

type Season = Readonly<{
  seasonNumber: number;
  airedCount: number;
  firstEpisodeNumber?: number;
}>;

/** Up to four seasons, specials maybe, some numbered on (S2 = E33…) */
const seasons: fc.Arbitrary<ReadonlyArray<Season>> = fc
  .uniqueArray(fc.integer({ max: 4, min: 0 }), { maxLength: 4, minLength: 1 })
  .chain((numbers) =>
    fc.tuple(
      ...numbers.map((seasonNumber) =>
        fc.record(
          {
            airedCount: fc.integer({ max: 6, min: 0 }),
            firstEpisodeNumber: fc.integer({ max: 40, min: 1 }),
            seasonNumber: fc.constant(seasonNumber),
          },
          { requiredKeys: ['airedCount', 'seasonNumber'] },
        ),
      ),
    ),
  );

const code = (seasonNumber: number, episodeNumber: number) =>
  episodeCode({ episodeNumber, seasonNumber });

const airedOf = (season: Season) =>
  episodeNumbersOf(season, season.airedCount).map((e) =>
    code(season.seasonNumber, e),
  );

/**
 * Marks for a show: each aired episode watched, skipped or open, plus codes
 * off the aired episodes (yet to air, below a numbered-on season's first,
 * an unlisted season, specials)
 */
const show = seasons.chain((list) => {
  const aired = list.flatMap(airedOf);
  const off = fc
    .record({
      episodeNumber: fc.integer({ max: 50, min: 0 }),
      seasonNumber: fc.integer({ max: 6, min: 0 }),
    })
    .map((ref) => code(ref.seasonNumber, ref.episodeNumber));
  return fc
    .record({
      marks: fc.tuple(
        ...aired.map(() =>
          fc.constantFrom('watched', 'watched', 'skipped', 'open'),
        ),
      ),
      offSkipped: fc.array(off, { maxLength: 2 }),
      offWatched: fc.array(off, { maxLength: 3 }),
    })
    .map(({ marks, offSkipped, offWatched }) => ({
      aired,
      seasons: list,
      skipped: [
        ...aired.filter((_, i) => marks[i] === 'skipped'),
        ...offSkipped,
      ],
      watched: [
        ...aired.filter((_, i) => marks[i] === 'watched'),
        ...offWatched.filter(
          (c) => !aired.includes(c) || marks[aired.indexOf(c)] === 'watched',
        ),
      ],
    }));
});

describe('showProgress (marking-23, marking-24)', () => {
  it('counts only aired regular episodes, numbered from each season’s first, by one identity', () => {
    fc.assert(
      fc.property(show, (input) => {
        const progress = showProgress(input);
        const regular = input.seasons
          .filter((s) => s.seasonNumber > 0)
          .sort((a, b) => a.seasonNumber - b.seasonNumber);
        const airedRegular = regular.flatMap(airedOf);
        expect(progress.aired.map((ref) => episodeCode(ref))).toEqual(
          airedRegular,
        );

        expect(progress.watched + progress.skipped + progress.open.length).toBe(
          progress.aired.length,
        );
        expect(progress.done).toBe(progress.watched + progress.skipped);

        const watched = new Set(input.watched);
        const skipped = new Set(input.skipped);
        // a row outside the aired episodes never counts
        expect(progress.watched).toBe(
          airedRegular.filter((c) => watched.has(c)).length,
        );
        expect(progress.skipped).toBe(
          airedRegular.filter((c) => !watched.has(c) && skipped.has(c)).length,
        );
        const started = input.watched.some(
          (c) => Number(c.slice(1, c.indexOf('E'))) > 0,
        );
        expect(progress.started).toBe(started);
        expect(progress.isFinished).toBe(
          started && progress.aired.length > 0 && progress.open.length === 0,
        );
        expect(progress.isComplete).toBe(
          progress.aired.length > 0 &&
            progress.watched === progress.aired.length,
        );

        // the seasons add up to the show, specials never in it
        const sum = (key: 'aired' | 'watched' | 'skipped' | 'open' | 'done') =>
          progress.seasons.reduce((total, season) => total + season[key], 0);
        expect(sum('aired')).toBe(progress.aired.length);
        expect(sum('watched')).toBe(progress.watched);
        expect(sum('skipped')).toBe(progress.skipped);
        expect(sum('open')).toBe(progress.open.length);
        expect(progress.seasons.every((s) => s.seasonNumber > 0)).toBe(true);
        for (const season of progress.seasons) {
          expect(season).toEqual(
            seasonCounts(
              regular.find((s) => s.seasonNumber === season.seasonNumber)!,
              input,
            ),
          );
        }
      }),
    );
  });

  it('has an Up next exactly while something aired is open, and it is one of them', () => {
    fc.assert(
      fc.property(show, (input) => {
        const progress = showProgress(input);
        if (progress.open.length === 0) {
          expect(progress.nextUp).toBeNull();
        } else {
          expect(progress.open).toContainEqual(progress.nextUp);
        }
      }),
    );
  });

  it('is Watching exactly when it has an Up next, once started (#1022)', () => {
    fc.assert(
      fc.property(show, (input) => {
        const progress = showProgress(input);
        if (progress.started) {
          expect(listStateOf(progress) === 'in_progress').toBe(
            progress.nextUp !== null,
          );
        }
      }),
    );
  });

  it('starts from the first open episode unless the viewer began at a later season', () => {
    fc.assert(
      fc.property(show, (input) => {
        const progress = showProgress(input);
        const firstWatched = progress.seasons.find((s) => s.watched > 0);
        if (!firstWatched || firstWatched.seasonNumber <= 1) {
          expect(progress.nextUp).toEqual(progress.open[0] ?? null);
        }
      }),
    );
  });

  it('never sends a viewer who began at a later season back while an episode after their furthest one is open', () => {
    fc.assert(
      fc.property(show, (input) => {
        const progress = showProgress(input);
        const firstWatched = progress.seasons.find((s) => s.watched > 0);
        const watched = new Set(input.watched);
        const furthest = progress.aired
          .filter((ref) => watched.has(episodeCode(ref)))
          .at(-1);
        if (!firstWatched || firstWatched.seasonNumber <= 1 || !furthest) {
          return;
        }
        const ahead = progress.open.filter(
          (ref) =>
            ref.seasonNumber > furthest.seasonNumber ||
            (ref.seasonNumber === furthest.seasonNumber &&
              ref.episodeNumber > furthest.episodeNumber),
        );
        if (ahead.length > 0) {
          expect(ahead).toContainEqual(progress.nextUp);
        }
      }),
    );
  });

  it('places a show by its progress: none unstarted or with nothing aired', () => {
    fc.assert(
      fc.property(show, (input) => {
        const progress = showProgress(input);
        const state = listStateOf(progress);
        if (!progress.started || progress.aired.length === 0) {
          expect(state).toBe('none');
        } else {
          expect(state).toBe(progress.isFinished ? 'watched' : 'in_progress');
        }
      }),
    );
  });

  it('a season is done with one watched and none open: skips alone never are', () => {
    fc.assert(
      fc.property(show, (input) => {
        for (const season of input.seasons) {
          const counts = seasonCounts(season, input);
          expect(isDone(counts)).toBe(counts.watched > 0 && counts.open === 0);
          if (counts.watched === 0) {
            expect(isDone(counts)).toBe(false);
          }
        }
      }),
    );
  });
});

describe('a season’s episode numbers (marking-23)', () => {
  it('run from its first number for its aired count', () => {
    fc.assert(
      fc.property(
        fc.option(fc.integer({ max: 600, min: 1 }), { nil: undefined }),
        fc.integer({ max: 60, min: -3 }),
        (first, count) => {
          const numbers = episodeNumbersOf(
            { firstEpisodeNumber: first },
            count,
          );
          expect(numbers).toHaveLength(Math.max(0, count));
          numbers.forEach((number, index) => {
            expect(number).toBe((first ?? 1) + index);
          });
          expect(firstEpisodeOf({ firstEpisodeNumber: first })).toBe(
            first ?? 1,
          );
        },
      ),
    );
  });
});

const DAY = 86_400_000;
const day = fc
  .integer({ max: 20_000, min: 10_000 })
  .map((n) => new Date(n * DAY).toISOString().slice(0, 10));

describe('the air-day rule (marking-22)', () => {
  it('an episode counts as aired from the start of its UTC air day', () => {
    fc.assert(
      fc.property(
        day,
        fc.integer({ max: 3 * DAY, min: -3 * DAY }),
        (date, offset) => {
          const start = Date.parse(`${date}T00:00:00Z`);
          expect(hasAiredAt(date, start + offset)).toBe(offset >= 0);
        },
      ),
    );
  });

  it('a season is fully aired only with its count aired, no later episode of it to come and its finale out', () => {
    fc.assert(
      fc.property(
        fc.integer({ max: 12, min: 0 }),
        fc.integer({ max: 12, min: 0 }),
        fc.option(fc.integer({ max: 30, min: 1 }), { nil: undefined }),
        fc.option(
          fc.record({
            airDate: fc.option(day, { nil: null }),
            episodeNumber: fc.integer({ max: 50, min: 1 }),
            seasonNumber: fc.integer({ max: 3, min: 1 }),
          }),
          { nil: null },
        ),
        fc.integer({ max: 20_000 * DAY, min: 10_000 * DAY }),
        (episodeCount, airedCount, firstEpisodeNumber, next, now) => {
          const last = (firstEpisodeNumber ?? 1) + episodeCount - 1;
          const season = {
            airedCount: Math.min(airedCount, episodeCount),
            episodeCount,
            firstEpisodeNumber,
            last: {
              airDate: new Date(now - DAY).toISOString().slice(0, 10),
              episodeNumber: last,
              episodeType: 'finale' as const,
              seasonNumber: 2,
            },
            next: next && {
              ...next,
              ...(next.seasonNumber === 2 &&
                next.episodeNumber === last && {
                  episodeType: 'finale' as const,
                }),
            },
            seasonNumber: 2,
            status: 'Returning Series',
          };
          const fully = isAllOut(season, now);
          // a date-only air date is midnight UTC: aired from then on
          const nextAired =
            next?.airDate != null && Date.parse(next.airDate) <= now;
          expect(fully).toBe(
            episodeCount > 0 &&
              season.airedCount === episodeCount &&
              // the next episode to air is another season's, or this one's
              // finale on its day: TMDB's count trails a season still airing
              (next?.seasonNumber !== 2 ||
                (nextAired &&
                  next.episodeNumber <= last &&
                  // an earlier episode named next: no finale sign, only
                  // three quiet weeks since it aired end the season
                  (next.episodeNumber === last ||
                    Date.parse(next.airDate as string) + 21 * DAY <= now))),
          );
        },
      ),
    );
  });
});

describe('lastWatchOf (marking-33)', () => {
  const watch = fc.record(
    {
      dateUnknown: fc.boolean(),
      episodeNumber: fc.integer({ max: 12, min: 1 }),
      seasonNumber: fc.integer({ max: 3, min: 0 }),
      watchedAt: fc.integer({ max: 20, min: 0 }),
    },
    { requiredKeys: ['episodeNumber', 'seasonNumber', 'watchedAt'] },
  );
  const later = (
    a: Readonly<{ seasonNumber: number; episodeNumber: number }>,
    b: Readonly<{ seasonNumber: number; episodeNumber: number }>,
  ) => a.seasonNumber - b.seasonNumber || a.episodeNumber - b.episodeNumber;

  it('is one record’s episode and date: the newest dated regular watch, highest on a tie', () => {
    fc.assert(
      fc.property(fc.array(watch, { maxLength: 8 }), (watches) => {
        const last = lastWatchOf(watches);
        const regular = watches.filter((w) => w.seasonNumber > 0);
        if (regular.length === 0) {
          expect(last).toBeNull();
          return;
        }
        const dated = regular.filter((w) => !w.dateUnknown);
        const pool = dated.length > 0 ? dated : regular;
        const newest = Math.max(...pool.map((w) => w.watchedAt));
        const candidates =
          dated.length > 0 ? pool.filter((w) => w.watchedAt === newest) : pool;
        const best = candidates.reduce((a, b) => (later(b, a) > 0 ? b : a));
        expect(last).toEqual({
          episodeNumber: best.episodeNumber,
          seasonNumber: best.seasonNumber,
          watchedAt: dated.length > 0 ? best.watchedAt : null,
        });
        // the episode and the date come from one record
        if (last?.watchedAt !== null) {
          expect(
            dated.some(
              (w) =>
                w.watchedAt === last?.watchedAt &&
                w.seasonNumber === last.seasonNumber &&
                w.episodeNumber === last.episodeNumber,
            ),
          ).toBe(true);
        }
      }),
    );
  });
});
