import 'server-only';

import type {
  AiringBinge,
  AppSeriesMe,
  SeriesDetails,
  SeriesRuntimes,
} from '@tvseri.es/schemas';
import { isStopped } from '@tvseri.es/utils';

import { isUnavailable } from '@/lib/cache/unavailable';
import { shouldAskFirstTracking } from '@/lib/marking/firstTracking';
import { nextEpisode } from '@/lib/marking/progress';
import { stoppedPlace } from '@/lib/marking/stop';
import type { SeriesBase } from '@/lib/marking/types';
import { waitingIn } from '@/lib/series/binge';
import {
  defaultSeasonNumber,
  panelRows,
  runtimesBySeason,
} from '@/lib/series/episodes/panelRows';
import { loadAiringBinge, loadRuntimes } from '@/lib/series/loaders';
import {
  NO_RUNTIMES,
  nextAirOf,
  progressLine,
} from '@/lib/series/progress/progressLine';
import { toShowSummary } from '@/lib/series/showSummary';

type Facts = Readonly<{
  binge: AiringBinge | null;
  runtimes: SeriesRuntimes;
}>;

/** What the line and the menu read besides the marks: the page's cached reads */
export async function seriesFactsOf(series: SeriesDetails): Promise<Facts> {
  const [binge, runtimes] = await Promise.all([
    loadAiringBinge(series.id),
    loadRuntimes(series.id),
  ]);
  return {
    binge,
    runtimes: isUnavailable(runtimes) ? NO_RUNTIMES : runtimes,
  };
}

/**
 * The hero's progress line as `ProgressBar` draws it for a viewer: the
 * binge day, their wait and where they stopped (as their prefs say: the
 * app has no tab state) swap the tail
 */
function progressOf(
  series: SeriesDetails,
  view: SeriesBase,
  { binge, runtimes }: Facts,
): AppSeriesMe['progress'] {
  const line = progressLine(view, {
    binge,
    next: nextAirOf(series),
    runtimes,
    stopped: stoppedPlace(view, isStopped(view.prefs)),
    waiting: waitingIn(binge, view.prefs?.waitSeason),
  });
  return {
    aired: line.aired,
    airing: line.airing,
    facts: line.parts.map((part) => ({
      icon: part.icon,
      kind: part.kind,
      short: part.short ?? null,
      text: part.text,
    })),
    label: line.label,
    percent: line.percent,
    runs: line.runs.map(({ count, state }) => ({ count, state })),
    share: line.share,
  };
}

/** The viewer's parts of the series page, by the page's rules */
export function toAppSeriesMe(
  series: SeriesDetails,
  view: SeriesBase,
  facts: Facts,
): AppSeriesMe {
  const show = toShowSummary(series, facts.binge);
  const nextUp = nextEpisode(view);
  const rows = panelRows(
    show,
    view,
    nextUp,
    runtimesBySeason(facts.runtimes),
    true,
  );
  return {
    askFirstTracking: shouldAskFirstTracking(view, true),
    lists: {
      favourite: view.status?.isFavorited === true,
      watchlist: view.status?.isWatchlisted === true,
    },
    nextUp: nextUp && {
      episodeNumber: nextUp.episodeNumber,
      seasonNumber: nextUp.seasonNumber,
    },
    progress: progressOf(series, view, facts),
    season: defaultSeasonNumber(show.seasons, nextUp) ?? 1,
    seasons: rows.map((row) => ({
      label: row.aria,
      number: row.seasonNumber,
      state: row.state.text,
      tone: row.state.tone,
    })),
  };
}
