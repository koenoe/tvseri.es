import 'server-only';

import type {
  AiringBinge,
  AppSeriesMe,
  EpisodeRef,
  SeriesCircle,
  SeriesCirclePerson,
  SeriesDetails,
  SeriesRuntimes,
} from '@tvseri.es/schemas';
import { isSnoozed, isStopped } from '@tvseri.es/utils';

import type { ViewerContext } from '@/auth/viewerContext';
import { bigKey, stopKey, waitKey } from '@/components/remote/keys';
import type { RemoteEpisode } from '@/components/remote/types';
import { isUnavailable } from '@/lib/cache/unavailable';
import { shouldAskFirstTracking } from '@/lib/marking/firstTracking';
import { nextEpisode, progressOf } from '@/lib/marking/progress';
import { placeToStop, stoppedPlace } from '@/lib/marking/stop';
import type { SeriesBase } from '@/lib/marking/types';
import { waitingIn } from '@/lib/series/binge';
import {
  defaultSeasonNumber,
  panelRows,
  runtimesBySeason,
} from '@/lib/series/episodes/panelRows';
import { loadAiringBinge, loadRuntimes } from '@/lib/series/loaders';
import { loadWallEpisodes } from '@/lib/series/pageLoaders';
import {
  NO_RUNTIMES,
  nextAirOf,
  progressLine,
} from '@/lib/series/progress/progressLine';
import { toShowSummary } from '@/lib/series/showSummary';
import { circleFor } from '@/lib/series/viewerCircle';
import { viewerViewOf } from './viewerView';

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
function lineOf(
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

function circlePeopleOf(circle: SeriesCircle | null): AppSeriesMe['circle'] {
  if (!circle || 'unavailable' in circle) {
    return [];
  }
  return circle.people.map((person: SeriesCirclePerson) => ({
    id: person.id,
    level: person.level,
    sharedCount: person.sharedCount,
    state: person.state,
    stopped: person.stopped ?? null,
    username: person.username,
  }));
}

function remoteOf(
  series: SeriesDetails,
  view: SeriesBase,
  facts: Facts,
  nextUp: EpisodeRef | null,
  episodes: ReadonlyArray<RemoteEpisode>,
  now: number,
): AppSeriesMe['remote'] {
  const counts = progressOf(view);
  const hasAired = counts.aired.length > 0;
  const finished = view.over && hasAired && nextUp === null;
  const nextToAir = nextAirOf(series);
  const nextModel = bigKey({
    episodes,
    finished,
    hasAired,
    nextEpisode: nextUp,
    nextToAir,
  });

  const stopped = isStopped(view.prefs);
  const snoozed = !stopped && isSnoozed(view.prefs, now);
  const snoozedUntil = snoozed ? (view.prefs?.snoozedUntil ?? null) : null;
  const keep = placeToStop(view, now)?.code ?? null;
  const stopModel = stopKey({
    finished,
    keep,
    nextEpisode: nextUp,
    pending: false,
    place: stoppedPlace(view, stopped),
    state: 'ready',
    stopped,
  });

  let snoozeDisabled = false;
  let snoozeMeta = '';
  if (stopped) {
    snoozeDisabled = true;
    snoozeMeta = 'You stopped this series';
  } else if (!snoozed) {
    if (!keep) {
      snoozeDisabled = true;
      snoozeMeta = 'Nothing watched yet';
    } else if (nextUp === null) {
      snoozeDisabled = true;
      snoozeMeta = finished
        ? 'Finished: nothing left to snooze'
        : 'All caught up';
    }
  }

  const waiting = waitingIn(facts.binge, view.prefs?.waitSeason);
  const waitModel = facts.binge
    ? (() => {
        const model = waitKey({
          binge: facts.binge,
          pending: false,
          state: 'ready',
          stopped,
          waiting,
        });
        return {
          disabled: model.disabled,
          finaleDate: facts.binge.date,
          label: model.label,
          latched: model.checked,
          meta: model.meta,
          seasonNumber: facts.binge.season,
        };
      })()
    : null;

  return {
    next: {
      disabled: nextModel.disabled,
      episode: nextModel.episode
        ? {
            episodeNumber: nextModel.episode.episodeNumber,
            seasonNumber: nextModel.episode.seasonNumber,
          }
        : null,
      label: nextModel.label,
      meta: nextModel.meta,
      still: nextModel.still,
    },
    snooze: {
      disabled: snoozeDisabled,
      label: snoozed ? 'Back to watching' : 'Snooze',
      latched: snoozed,
      meta: snoozeMeta,
      snoozedUntil,
    },
    stop: {
      disabled: stopModel.disabled,
      label: stopModel.label,
      latched: stopModel.latched,
      meta: stopModel.meta,
    },
    wait: waitModel,
  };
}

/** The viewer's parts of the series page, by the page's rules */
function toAppSeriesMe(
  series: SeriesDetails,
  view: SeriesBase,
  facts: Facts,
  circle: SeriesCircle | null = null,
  episodes: ReadonlyArray<RemoteEpisode> = [],
  now = Date.now(),
): AppSeriesMe {
  const show = toShowSummary(series, facts.binge);
  const nextUp = nextEpisode(view);
  const counts = progressOf(view);
  const rows = panelRows(
    show,
    view,
    nextUp,
    runtimesBySeason(facts.runtimes),
    true,
  );
  return {
    airedCount: counts.aired.length,
    allWatched:
      counts.aired.length > 0 && counts.watched >= counts.aired.length,
    askFirstTracking: shouldAskFirstTracking(view, true),
    circle: circlePeopleOf(circle),
    lists: {
      favourite: view.status?.isFavorited === true,
      watchlist: view.status?.isWatchlisted === true,
    },
    neverAskBefore: view.prefs?.neverAskBefore === true,
    nextUp: nextUp && {
      episodeNumber: nextUp.episodeNumber,
      seasonNumber: nextUp.seasonNumber,
    },
    progress: lineOf(series, view, facts),
    remote: remoteOf(series, view, facts, nextUp, episodes, now),
    season: defaultSeasonNumber(show.seasons, nextUp) ?? 1,
    seasons: rows.map((row) => ({
      label: row.aria,
      number: row.seasonNumber,
      state: row.state.text,
      tone: row.state.tone,
    })),
    started: counts.watched > 0 || counts.skipped > 0,
    watchedCount: counts.watched,
  };
}

/** Loads the viewer's parts, circle, facts and next episode still for one series */
export async function answerSeriesMe(
  viewer: ViewerContext,
  series: SeriesDetails,
): Promise<AppSeriesMe> {
  const [view, facts, circle] = await Promise.all([
    viewerViewOf(viewer, series),
    seriesFactsOf(series),
    circleFor(viewer, series.id),
  ]);
  const nextUp = nextEpisode(view);
  let episodes: ReadonlyArray<RemoteEpisode> = [];
  if (nextUp) {
    const season = await loadWallEpisodes(series.id, nextUp.seasonNumber);
    if (season) {
      episodes = season.episodes.map((episode) => ({
        episodeNumber: episode.episodeNumber,
        seasonNumber: nextUp.seasonNumber,
        still: episode.stillImage || null,
        title: episode.title || `Episode ${episode.episodeNumber}`,
      }));
    }
  }
  return toAppSeriesMe(series, view, facts, circle, episodes);
}
