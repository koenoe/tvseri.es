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
 * - Another season's minutes: the item carries the anchor season's only;
 *   episode runtimes aren't generated, so minutes are the series average.
 * - Undo back to nothing watched of a show started before the page loaded:
 *   the store never saw its parked watchlist entry (marking README).
 *
 * Open differences, where the tab has the marks but draws otherwise. Left
 * out here, not pinned, until the owner says which side is right:
 * - The first mark of a series on the watchlist: the API parks the entry
 *   and its reads say off the watchlist; the control keeps the streamed
 *   `onWatchlist`, on.
 * - A press that leaves the kind and the next episode as they were keeps
 *   the server's season count (`liveControlState` keeps the streamed state
 *   so a warm-up never redraws), where the server counts the new mark.
 * - Up next moves on only once its own episode has a mark (`liveUpNext`'s
 *   anchor): any other press leaves the server's tile, its Last watched
 *   and counts included, and an unmark of an earlier episode leaves it
 *   ahead of what the next load shows.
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
    // a placed show's entry is parked, and no read counts a parked entry
    onWatchlist: scenario.listed && placed === 'none',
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
        const seeded = viewOf(scenario);
        const streamed = toControlState(apiStateOf(seeded, scenario));
        // the seed's watchlist is the entry the server reads: none once parked
        const before: SeriesBase = {
          ...seeded,
          status: { isFavorited: false, isWatchlisted: streamed.onWatchlist },
        };
        const after = applyOp(before, scenario.op);
        const truth = toControlState(apiStateOf(after, scenario));
        const drawn = liveControlState(streamed, after, null, SERIES_ID);
        const started = (state: typeof truth) =>
          state.kind !== 'new' && state.kind !== 'watchlist';
        // Undo back to nothing watched: the parked entry the store never saw
        fc.pre(!(scenario.listed && !streamed.onWatchlist && !started(truth)));
        // open: the first mark parks the entry (see above)
        fc.pre(!(streamed.onWatchlist && started(truth)));

        expect(drawn.kind).toBe(truth.kind);
        expect(drawn.onWatchlist).toBe(truth.onWatchlist);
        if (drawn.kind === 'watching' && truth.kind === 'watching') {
          expect(drawn.next).toEqual(truth.next);
          // open: a press that keeps the next episode keeps the old count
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
        // open: until its episode has a mark the tab draws the server's
        // tile, untouched (`liveUpNext`'s anchor, see above)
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
