import {
  type AiringBinge,
  episodeCode,
  type SeriesFacts,
} from '@tvseri.es/schemas';
import {
  airingSeasonOf,
  allOutSeasonsAt,
  analyzeShow,
  buildAlmostDone,
  buildCatchingUp,
  buildOutNow,
  buildUpNext,
  isStopped,
  listStateOf,
  progressAt,
} from '@tvseri.es/utils';

import { applyPending } from '../state';
import type { MarkingOp, SeriesBase } from '../types';
import { isSetAsideHere } from '../wait';
import { NOW, type Scenario } from './seriesScenario';

/*
 * The API's side of marking-51 for one scenario (`seriesScenario`): what
 * its rules from @tvseri.es/utils answer for the store's view of the show,
 * the overview's blocks included, and the press the tab draws.
 */

/** The API's input for one show: its facts, prefs and watched items */
export const showInputOf = (view: SeriesBase, scenario: Scenario) => ({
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
export const apiPlacementOf = (view: SeriesBase, scenario: Scenario) =>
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

/** The overview's Up next tile: In progress shows only (`writeState`, the overview) */
export const upNextOf = (view: SeriesBase, scenario: Scenario) =>
  apiPlacementOf(view, scenario) === 'in_progress'
    ? (buildUpNext([analyzeShow(showInputOf(view, scenario), NOW)])[0] ?? null)
    : null;

/** The overview's other lanes: In progress shows only, as Up next */
const overviewOf = (view: SeriesBase, scenario: Scenario) =>
  apiPlacementOf(view, scenario) === 'in_progress'
    ? analyzeShow(showInputOf(view, scenario), NOW)
    : null;

export const catchingUpOf = (view: SeriesBase, scenario: Scenario) => {
  const state = overviewOf(view, scenario);
  return state ? (buildCatchingUp([state], NOW)[0] ?? null) : null;
};

export const almostDoneOf = (view: SeriesBase, scenario: Scenario) => {
  const state = overviewOf(view, scenario);
  return state ? (buildAlmostDone([state]).items[0] ?? null) : null;
};

/** Out now lists a season that just came out in full instead (`completeSeason`) */
export const seasonJustOut = (view: SeriesBase, scenario: Scenario) => {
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

/** The press on top of the seed, and whether the lanes set the show aside */
export const pressed = (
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
