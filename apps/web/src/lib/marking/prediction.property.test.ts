import {
  type AiringBinge,
  episodeCode,
  type SeriesFacts,
  type UpNextItem,
} from '@tvseri.es/schemas';
import {
  airingSeasonOf,
  allOutSeasonsAt,
  analyzeShow,
  buildUpNext,
  caughtUpState,
  isOver,
  isStopped,
  listStateOf,
  progressAt,
  seriesViewerState,
} from '@tvseri.es/utils';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { liveControlState, toControlState } from './controlState';
import { markedIn } from './progress';
import { applyOp } from './state';
import {
  NOW,
  type Scenario,
  SERIES_ID,
  scenarioArb,
  viewOf,
} from './testing/seriesScenario';
import type { SeriesBase } from './types';
import { liveUpNext } from './upNext';
import { isSetAsideHere } from './wait';

/*
 * marking-51: the frame before the server answers draws what the server
 * will answer. After any mark, unmark, skip or unskip, the web's prediction
 * (`liveControlState`, `liveUpNext` with the lanes' `isSetAsideHere`) equals
 * what the API's rules (`seriesViewerState`, `analyzeShow`, `buildUpNext`,
 * shared from @tvseri.es/utils) compute from the same series, marks and
 * prefs at the same instant.
 *
 * Both sides end in `showProgress`, so what this holds is everything
 * around it: the web reads the series answer's seasons (aired counts
 * worked out once, on the server) where the API reads TMDB's facts and the
 * time; the web's state kind, next episode and counts against the API's
 * list placement and viewer state; Up next's anchor moving on against the
 * overview building the block again.
 *
 * Where the web can't know (by design), the generator or the comparison
 * leaves it out:
 * - Nothing aired: the API keeps a started show's lists as they were
 *   (lists-9), which no single read shows.
 * - A wait on a season other than the airing one: the tab knows only the
 *   binge it read for the airing season, and takes it as bingeable (the
 *   read answers null for a season out at once or daily).
 * - Prefs stay as they are across the press: a mark that ends a stop or a
 *   wait is the command layer's and the write route's (marking-46). So a
 *   stop or a running snooze has the show out of Up next before and after,
 *   and only a wait meets a press here (`hooks.setAside.test.tsx` holds
 *   the other two).
 * - Up to date's next air date, and Up next's `nextToAir`, `binge`,
 *   `allOutOn` and a new `nextSeasonTba`: TMDB's next episode and the
 *   season reads aren't in the store.
 * - Another season's minutes: the item carries the anchor season's only.
 * - A state whose kind and next episode the server already had keeps the
 *   server's counts (`liveControlState`: a warm-up never redraws a control).
 * - Up next moves on only once its own episode has a mark (`liveUpNext`'s
 *   anchor); until then the tile is the server's, so an unmark of an
 *   earlier episode leaves it ahead of what the next load shows.
 */

/** The API's input for one show: its facts, prefs and watched items */
const showInputOf = (view: SeriesBase, scenario: Scenario) => ({
  facts: scenario.facts,
  prefs: {
    paused: scenario.prefs.paused,
    pausedAt: scenario.prefs.pausedAt,
    skipped: view.skipped,
    snoozedUntil: scenario.prefs.snoozedUntil,
    waitSeason: scenario.prefs.waitSeason,
  },
  watched: Object.entries(view.watched).map(([code, record]) => {
    const [, season = '0', episode = '0'] = /^S(\d+)E(\d+)$/.exec(code) ?? [];
    return {
      episodeNumber: Number(episode),
      seasonNumber: Number(season),
      watchedAt: record.watchedAt,
      ...(record.dateUnknown ? { dateUnknown: true } : {}),
    };
  }),
});

/**
 * The API's viewer state for these marks: list placement by the API's rule
 * (`listStateOf` on the aired episodes; caught up is Up to date while the
 * series runs, `caughtUpState`), then `seriesViewerState`
 */
const apiStateOf = (view: SeriesBase, scenario: Scenario) => {
  const input = showInputOf(view, scenario);
  const placed = listStateOf(
    progressAt(
      scenario.facts,
      {
        skipped: view.skipped,
        watched: input.watched
          .filter((item) => item.seasonNumber > 0)
          .map((item) => episodeCode(item)),
      },
      NOW,
    ),
  );
  const finished = placed === 'watched';
  return seriesViewerState({
    facts: scenario.facts,
    finished,
    inProgress: placed === 'in_progress',
    // a started show's entry is parked: the server's read keeps saying so
    onWatchlist: scenario.listed,
    show: (facts) => analyzeShow({ ...input, facts }, NOW),
    upToDate:
      finished &&
      caughtUpState({ over: isOver(scenario.facts) }) === 'up-to-date',
  });
};

const upNextOf = (view: SeriesBase, scenario: Scenario) =>
  buildUpNext([analyzeShow(showInputOf(view, scenario), NOW)])[0] ?? null;

/** The binge day the tab read for the airing season, while it isn't all out */
const bingeOf = (facts: SeriesFacts): AiringBinge | null => {
  const airing = airingSeasonOf(facts);
  return airing === null || allOutSeasonsAt(facts, NOW).has(airing)
    ? null
    : { count: 1, date: null, season: airing };
};

const hasAired = (scenario: Scenario) =>
  scenario.seasons.some(
    (season) => season.seasonNumber > 0 && season.airedEpisodeCount > 0,
  );

/** What Up next draws that both sides know */
const known = (item: UpNextItem, sameSeason: boolean, tba: boolean) => ({
  code: item.code,
  episode: item.episode,
  firstEpisodeNumber: item.firstEpisodeNumber,
  isLatest: item.isLatest,
  lastWatchedAt: item.lastWatchedAt,
  lastWatchedCode: item.lastWatchedCode,
  season: item.season,
  seasonDone: item.seasonDone,
  seasonFinale: item.seasonFinale,
  seasonTotal: item.seasonTotal,
  seasonWatched: item.seasonWatched,
  toWatch: item.toWatch,
  ...(tba ? { nextSeasonTba: item.nextSeasonTba } : {}),
  ...(sameSeason
    ? {
        runtime: item.runtime,
        seasonRuntimes: item.seasonRuntimes,
        timeLeftMinutes: item.timeLeftMinutes,
      }
    : {}),
});

describe('the web’s prediction is the API’s rule (marking-51)', () => {
  it('the controls: after any press, the state the tab draws is the state the server answers', () => {
    fc.assert(
      fc.property(scenarioArb, (scenario) => {
        fc.pre(hasAired(scenario));
        const before = viewOf(scenario);
        const after = applyOp(before, scenario.op);
        const streamed = toControlState(apiStateOf(before, scenario));
        const truth = toControlState(apiStateOf(after, scenario));
        const drawn = liveControlState(streamed, after, null, SERIES_ID);

        expect(drawn.kind).toBe(truth.kind);
        expect(drawn.onWatchlist).toBe(truth.onWatchlist);
        if (drawn.kind === 'watching' && truth.kind === 'watching') {
          expect(drawn.next).toEqual(truth.next);
          if (drawn !== streamed) {
            expect(drawn.seasonTotal).toBe(truth.seasonTotal);
            expect(drawn.seasonWatched).toBe(truth.seasonWatched);
          }
        }
      }),
      { numRuns: 500, seed: 20261205 },
    );
  });

  it('Up next: after any press, the tile the tab draws is the one the next load builds', () => {
    fc.assert(
      fc.property(scenarioArb, (scenario) => {
        const before = viewOf(scenario);
        const item = upNextOf(before, scenario);
        // the server listed the show: the tab only moves items it was sent
        fc.pre(item !== null);
        const after = applyOp(before, scenario.op);
        // the tab moves the tile on once its episode has a mark; until then
        // it draws the server's tile, untouched (`liveUpNext`)
        fc.pre(markedIn(after)(item.code));
        const truth = upNextOf(after, scenario);
        const setAside = isSetAsideHere(after, {
          binge: bingeOf(scenario.facts),
          now: NOW,
          stopped: isStopped(scenario.prefs),
        });
        const drawn = setAside ? null : liveUpNext(item, after);

        expect(drawn === null).toBe(truth === null);
        if (drawn && truth) {
          const sameSeason = drawn.season === item.season;
          // a new finale's "Next season TBA" needs TMDB's next episode
          const tba = item.nextSeasonTba || !truth.seasonFinale;
          expect(known(drawn, sameSeason, tba)).toEqual(
            known(truth, sameSeason, tba),
          );
        }
      }),
      { numRuns: 500, seed: 20261205 },
    );
  });
});
