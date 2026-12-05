import {
  type AiringBinge,
  type AlmostDoneItem,
  type CatchingUpItem,
  episodeCode,
  type SeriesFacts,
  type UpNextItem,
} from '@tvseri.es/schemas';
import {
  airingSeasonOf,
  allOutSeasonsAt,
  analyzeShow,
  buildAlmostDone,
  buildCatchingUp,
  buildOutNow,
  buildUpNext,
  caughtUpState,
  isOver,
  isStopped,
  listStateOf,
  progressAt,
  seriesViewerState,
  viewerStateSeriesOf,
} from '@tvseri.es/utils';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { liveAlmostDone } from '@/app/(site)/u/[username]/(profile)/_components/overview/almost-done/live';
import { liveCatchingUp } from '@/app/(site)/u/[username]/(profile)/_components/overview/catching-up/live';

import { liveControlState, toControlState } from './controlState';
import { applyPending } from './state';
import {
  NOW,
  type Scenario,
  SERIES_ID,
  scenarioArb,
  viewOf,
} from './testing/seriesScenario';
import type { MarkingOp, SeriesBase } from './types';
import { liveUpNext, upNextProofOf } from './upNext';
import { isSetAsideHere } from './wait';

/*
 * marking-51: the frame before the server answers draws what the server
 * will answer. After any mark, unmark, skip or unskip, the web's prediction
 * (`liveControlState`; `liveUpNext`, `liveCatchingUp` and `liveAlmostDone`
 * with the lanes' `isSetAsideHere`) equals what the API's rules
 * (`seriesViewerState`, `analyzeShow`, `buildUpNext`, `buildCatchingUp`,
 * `buildAlmostDone`, shared from @tvseri.es/utils) compute from the same
 * series, marks and prefs at the same instant.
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
 *   Catching up's minutes past the episodes it was sent (or Up next's
 *   season) aren't known: the tab says none, never a wrong one.
 * - A season that came out in full in the last 14 days: Out now lists it
 *   instead of Catching up from the day it did (`completeSeason`), which
 *   only TMDB's dates say.
 * - Undo back to nothing watched of a show started before the page loaded:
 *   the store never saw its parked watchlist entry (marking README).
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

/** The API's list placement for these marks (`listStateOf`) */
const apiPlacementOf = (view: SeriesBase, scenario: Scenario) =>
  listStateOf(
    progressAt(
      scenario.facts,
      {
        skipped: view.skipped,
        watched: showInputOf(view, scenario)
          .watched.filter((item) => item.seasonNumber > 0)
          .map((item) => episodeCode(item)),
      },
      NOW,
    ),
  );

/**
 * The API's viewer state for these marks: list placement by the API's rule
 * (`listStateOf` on the aired episodes; caught up is Up to date while the
 * series runs, `caughtUpState`), then `seriesViewerState`
 */
const apiStateOf = (view: SeriesBase, scenario: Scenario) => {
  const input = showInputOf(view, scenario);
  const placed = apiPlacementOf(view, scenario);
  const finished = placed === 'watched';
  return seriesViewerState({
    finished,
    inProgress: placed === 'in_progress',
    // a placed show's entry is parked, and no read counts a parked entry
    onWatchlist: scenario.listed && placed === 'none',
    series: viewerStateSeriesOf(
      scenario.facts,
      () => analyzeShow(input, NOW).progress,
    ),
    upToDate:
      finished &&
      caughtUpState({ over: isOver(scenario.facts) }) === 'up-to-date',
  });
};

/** The overview's Up next tile: In progress shows only (`writeState`, the overview) */
const upNextOf = (view: SeriesBase, scenario: Scenario) =>
  apiPlacementOf(view, scenario) === 'in_progress'
    ? (buildUpNext([analyzeShow(showInputOf(view, scenario), NOW)])[0] ?? null)
    : null;

/** The overview's other lanes: In progress shows only, as Up next */
const overviewOf = (view: SeriesBase, scenario: Scenario) =>
  apiPlacementOf(view, scenario) === 'in_progress'
    ? analyzeShow(showInputOf(view, scenario), NOW)
    : null;

const catchingUpOf = (view: SeriesBase, scenario: Scenario) => {
  const state = overviewOf(view, scenario);
  return state ? (buildCatchingUp([state], NOW)[0] ?? null) : null;
};

const almostDoneOf = (view: SeriesBase, scenario: Scenario) => {
  const state = overviewOf(view, scenario);
  return state ? (buildAlmostDone([state]).items[0] ?? null) : null;
};

/** Out now lists a season that just came out in full instead (`completeSeason`) */
const seasonJustOut = (view: SeriesBase, scenario: Scenario) => {
  const state = overviewOf(view, scenario);
  return state
    ? buildOutNow([state], NOW).some((row) => row.kind === 'season-complete')
    : false;
};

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

/** A Catching up row as both sides know it: minutes only where the tab says some */
const knownRun = (item: CatchingUpItem, drawn: CatchingUpItem) => ({
  episodeRuntimes: item.episodeRuntimes.map((minutes, index) =>
    drawn.episodeRuntimes[index] ? minutes : 0,
  ),
  episodes: item.episodes,
  nextUp: item.nextUp,
  runtimeMinutes: drawn.runtimeMinutes === null ? null : item.runtimeMinutes,
  runway: item.runway,
  waiting: item.waiting,
});

/** An Almost done row as both sides know it: the time only for the season Up next sent */
const knownRow = (item: AlmostDoneItem, sameSeason: boolean) => ({
  code: item.code,
  firstEpisodeNumber: item.firstEpisodeNumber,
  season: item.season,
  seasonTotal: item.seasonTotal,
  toGo: item.toGo,
  unwatchedEpisodes: item.unwatchedEpisodes,
  ...(sameSeason ? { timeLeftMinutes: item.timeLeftMinutes } : {}),
});

/** The press on top of the seed, and whether the lanes set the show aside */
const pressed = (
  scenario: Scenario & Readonly<{ op: MarkingOp }>,
  before: SeriesBase,
) => {
  const after = applyPending(before, [{ id: 1, op: scenario.op }]);
  const setAside = isSetAsideHere(after, {
    binge: bingeOf(scenario.facts),
    now: NOW,
    stopped: isStopped(scenario.prefs),
  });
  return { after, setAside };
};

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
        // the store's view: the press on top of the seed (`applyPending`)
        const after = applyPending(before, [{ id: 1, op: scenario.op }]);
        const truth = toControlState(apiStateOf(after, scenario));
        const drawn = liveControlState(streamed, after, null, SERIES_ID);
        const started = (state: typeof truth) =>
          state.kind !== 'new' && state.kind !== 'watchlist';
        // Undo back to nothing watched: the parked entry the store never saw
        fc.pre(!(scenario.listed && !streamed.onWatchlist && !started(truth)));

        expect(drawn.kind).toBe(truth.kind);
        expect(drawn.onWatchlist).toBe(truth.onWatchlist);
        if (drawn.kind === 'watching' && truth.kind === 'watching') {
          expect(drawn.next).toEqual(truth.next);
          expect(drawn.seasonTotal).toBe(truth.seasonTotal);
          expect(drawn.seasonWatched).toBe(truth.seasonWatched);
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
        const after = applyPending(before, [{ id: 1, op: scenario.op }]);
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

  it('Catching up: after any press, the row the tab draws is the one the next load builds', () => {
    fc.assert(
      fc.property(scenarioArb, (scenario) => {
        const before = viewOf(scenario);
        const item = catchingUpOf(before, scenario);
        const upNext = upNextOf(before, scenario);
        // the server listed the show: the tab only moves rows it was sent
        fc.pre(item !== null && upNext !== null);
        const { after, setAside } = pressed(scenario, before);
        fc.pre(!seasonJustOut(after, scenario));
        const truth = catchingUpOf(after, scenario);
        const drawn = setAside
          ? null
          : liveCatchingUp(item, after, upNextProofOf(upNext));

        expect(drawn === null).toBe(truth === null);
        if (drawn && truth) {
          expect(knownRun(drawn, drawn)).toEqual(knownRun(truth, drawn));
        }
      }),
      { numRuns: 500, seed: 20261205 },
    );
  });

  it('Almost done: after any press, the row the tab draws is the one the next load builds', () => {
    fc.assert(
      fc.property(scenarioArb, (scenario) => {
        const before = viewOf(scenario);
        const item = almostDoneOf(before, scenario);
        const upNext = upNextOf(before, scenario);
        fc.pre(item !== null && upNext !== null);
        const { after, setAside } = pressed(scenario, before);
        const truth = almostDoneOf(after, scenario);
        const drawn = setAside
          ? null
          : liveAlmostDone(item, after, upNextProofOf(upNext));

        expect(drawn === null).toBe(truth === null);
        if (drawn && truth) {
          const sameSeason = drawn.season === item.season;
          expect(knownRow(drawn, sameSeason)).toEqual(
            knownRow(truth, sameSeason),
          );
        }
      }),
      { numRuns: 500, seed: 20261205 },
    );
  });
});
