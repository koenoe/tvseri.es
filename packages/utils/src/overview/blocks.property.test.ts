import type { SeriesPrefs } from '@tvseri.es/schemas';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { isSnoozed } from '../series/snoozed';
import { isStopped } from '../series/stopped';
import { isSetAside } from '../series/wait';
import { buildAlmostDone } from './almostDone';
import { buildCatchingUp } from './catchingUp';
import { DAY, day, facts, NOW } from './fixtures';
import { buildOutNow } from './outNow';
import { buildPaused } from './paused';
import { analyzeShow } from './showState';
import { buildUpNext } from './upNext';

fc.configureGlobal({ numRuns: 400, seed: 20261130 });

/**
 * A show as TMDB describes it around today: seasons 1..n, every episode up to
 * the last aired one out (that one 0–20 days ago, a finale or not), the next
 * one dated after today or nothing, later seasons not started
 */
const showArb = fc
  .record({
    counts: fc.array(fc.integer({ max: 6, min: 1 }), {
      maxLength: 3,
      minLength: 1,
    }),
    daysAgo: fc.integer({ max: 20, min: 0 }),
    finale: fc.boolean(),
    lastAt: fc.nat(),
    nextIn: fc.integer({ max: 40, min: 1 }),
    status: fc.constantFrom('Returning Series', 'Ended', 'Canceled'),
  })
  .map(({ counts, daysAgo, finale, lastAt, nextIn, status }) => {
    const order = counts.flatMap((count, index) =>
      Array.from({ length: count }, (_, episode) => ({
        episodeNumber: episode + 1,
        seasonNumber: index + 1,
      })),
    );
    const at = lastAt % order.length;
    const last = order[at]!;
    const next = order[at + 1] ?? null;
    return facts({
      lastEpisodeToAir: {
        airDate: day(-daysAgo),
        ...last,
        ...(finale && next?.seasonNumber !== last.seasonNumber
          ? { episodeType: 'finale' }
          : {}),
        runtime: 50,
      },
      nextEpisodeToAir: next
        ? { airDate: day(nextIn), ...next, runtime: 50 }
        : null,
      numberOfEpisodes: order.length,
      seasons: counts.map((episodeCount, index) => ({
        airDate:
          index + 1 <= last.seasonNumber ? '2020-01-01' : day(nextIn + 30),
        episodeCount,
        seasonNumber: index + 1,
      })),
      status,
    });
  });

type Prefs = Pick<SeriesPrefs, 'skipped' | 'paused' | 'pausedAt'> &
  Partial<Pick<SeriesPrefs, 'snoozedUntil' | 'waitSeason'>>;

const prefsArb: fc.Arbitrary<Prefs> = fc.record({
  paused: fc.constantFrom(null, 'keep', 'stop', 'hide', 'snooze'),
  pausedAt: fc.constant(NOW - 200 * DAY),
  skipped: fc.constant([]),
  // a snooze that runs out before, at or after now
  snoozedUntil: fc.option(fc.constantFrom(NOW - 1, NOW, NOW + DAY), {
    nil: null,
  }),
  waitSeason: fc.option(
    fc.record({
      at: fc.constant(NOW - 200 * DAY),
      season: fc.integer({ max: 3, min: 1 }),
      until: fc.constant(null),
    }),
    { nil: null },
  ),
}) as fc.Arbitrary<Prefs>;

const stateArb = fc
  .tuple(showArb, prefsArb, fc.array(fc.boolean(), { maxLength: 18 }), fc.nat())
  .map(([show, prefs, picks, id]) => {
    const episodes = show.seasons.flatMap((season) =>
      Array.from({ length: season.episodeCount }, (_, episode) => ({
        episodeNumber: episode + 1,
        seasonNumber: season.seasonNumber,
      })),
    );
    const watched = episodes
      .filter((_, index) => picks[index])
      .map((episode) => ({ ...episode, watchedAt: NOW - 120 * DAY }));
    return {
      prefs,
      state: analyzeShow(
        { facts: { ...show, id: id + 1 }, prefs, watched },
        NOW,
      ),
    };
  });

describe('the overview’s watch-this-now blocks (overview-1)', () => {
  it('a stopped, snoozed or waiting series is in none of Up next, Out now, Almost done, Catching up or Paused', () => {
    fc.assert(
      fc.property(stateArb, ({ prefs, state }) => {
        const setAside =
          isStopped(prefs) ||
          isSnoozed(prefs, NOW) ||
          isSetAside(state.waiting, state.nextUp?.season);
        fc.pre(setAside);
        const almostDone = buildAlmostDone([state]);
        expect(almostDone.closest).toBeNull();
        const ids = [
          ...buildUpNext([state]),
          ...buildOutNow([state], NOW),
          ...almostDone.items,
          ...buildCatchingUp([state], NOW),
          ...buildPaused([state], NOW),
        ].map((item) => item.seriesId);
        expect(ids).toEqual([]);
      }),
    );
  });
});
