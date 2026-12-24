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
import {
  bigKey,
  snoozeOffReason,
  stopKey,
  waitKey,
} from '@/components/remote/keys';
import type { RemoteEpisode } from '@/components/remote/types';
import { isUnavailable } from '@/lib/cache/unavailable';
import { sharedSeries } from '@/lib/circle/levels';
import { estimateNote } from '@/lib/format/returnEstimate';
import { resolveRegionFromParam } from '@/lib/geo';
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
import { loadRatingAndWhere, loadWallEpisodes } from '@/lib/series/pageLoaders';
import {
  NO_RUNTIMES,
  nextAirOf,
  progressLine,
} from '@/lib/series/progress/progressLine';
import { toShowSummary } from '@/lib/series/showSummary';
import { circleFor } from '@/lib/series/viewerCircle';
import type { Where } from '@/lib/watchProviders/pickWhere';
import { optionalRead } from '../optionalRead';
import { viewerViewOf } from './viewerView';

/** The meta row's service (`RatingAndProvider`): a visitor's or the viewer's own */
export function providerOf(
  where: Where | null | undefined,
): AppSeriesMe['provider'] {
  return where
    ? {
        kind: where.kind,
        label: where.text,
        logo: where.logo,
      }
    : null;
}

type Facts = Readonly<{
  binge: AiringBinge | null;
  runtimes: SeriesRuntimes;
  /** One didn't load: a public answer built from them is kept briefly */
  degraded: boolean;
}>;

/** What the line and the menu read besides the marks: the page's cached reads */
export async function seriesFactsOf(series: SeriesDetails): Promise<Facts> {
  const [binge, runtimes] = await Promise.all([
    loadAiringBinge(series.id),
    loadRuntimes(series.id),
  ]);
  return {
    binge: isUnavailable(binge) ? null : binge,
    degraded: isUnavailable(binge) || isUnavailable(runtimes),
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
    sharedLine: sharedSeries(person.sharedCount),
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
  const nextSeason =
    series.nextSeason &&
    'estimate' in series.nextSeason &&
    series.nextSeason.estimate
      ? estimateNote(series.nextSeason.season, series.nextSeason.estimate)
      : undefined;
  const nextModel = bigKey({
    episodes,
    finished,
    hasAired,
    nextEpisode: nextUp,
    nextSeason,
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

  // The app words the back day itself (`snoozedUntil`): only the reason S
  // is off rides in the answer
  const snoozeOff = snoozed
    ? null
    : snoozeOffReason({ finished, keep, nextEpisode: nextUp, stopped });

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
      estimate: nextModel.estimate
        ? {
            confidence: nextModel.estimate.confidence,
            spoken: nextModel.estimate.spoken,
            text: nextModel.estimate.text,
          }
        : null,
      label: nextModel.label,
      meta: nextModel.meta,
      still: nextModel.still,
    },
    snooze: {
      disabled: snoozeOff !== null,
      label: snoozed ? 'Back to watching' : 'Snooze',
      latched: snoozed,
      meta: snoozeOff ?? '',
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
  circle: SeriesCircle | null,
  episodes: ReadonlyArray<RemoteEpisode>,
  provider: AppSeriesMe['provider'],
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
      counts.aired.length > 0 &&
      counts.watched > 0 &&
      counts.watched + counts.skipped >= counts.aired.length,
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
    provider,
    remote: remoteOf(series, view, facts, nextUp, episodes, now),
    season: defaultSeasonNumber(show.seasons, nextUp) ?? 1,
    seasons: rows.map((row) => ({
      label: row.aria,
      number: row.seasonNumber,
      segments: row.segments.map(({ flex, kind }) => ({ flex, kind })),
      state: row.state.text,
      tone: row.state.tone,
    })),
    started: counts.watched > 0 || counts.skipped > 0,
    watchedCount: counts.watched,
  };
}

/**
 * Loads the viewer's parts, circle, facts, personalised provider and next
 * episode still; from `view` when the caller read the marks already
 */
export async function answerSeriesMe(
  viewer: ViewerContext,
  series: SeriesDetails,
  regionParam: string | null,
  view: Promise<SeriesBase> = viewerViewOf(viewer, series),
): Promise<AppSeriesMe> {
  const [marks, facts, circle, user] = await Promise.all([
    view,
    seriesFactsOf(series),
    circleFor(viewer, series.id),
    optionalRead(viewer.user()),
  ]);
  const region = resolveRegionFromParam(user, regionParam);
  const services = user?.watchProviders ?? [];
  const nextUp = nextEpisode(marks);
  const [season, whereResult] = await Promise.all([
    nextUp
      ? loadWallEpisodes(series.id, nextUp.seasonNumber)
      : Promise.resolve(null),
    loadRatingAndWhere(series.id, region, services).catch(() => null),
  ]);
  let episodes: ReadonlyArray<RemoteEpisode> = [];
  if (nextUp && season) {
    episodes = season.episodes.map((episode) => ({
      episodeNumber: episode.episodeNumber,
      seasonNumber: nextUp.seasonNumber,
      still: episode.stillImage || null,
      title: episode.title || `Episode ${episode.episodeNumber}`,
    }));
  }
  return toAppSeriesMe(
    series,
    marks,
    facts,
    circle,
    episodes,
    providerOf(whereResult?.where),
  );
}
