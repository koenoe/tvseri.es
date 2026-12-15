import {
  type BingeDay,
  episodeCode,
  type SeriesFacts,
  type SeriesPrefs,
  type SeriesRuntimes,
  type WaitSeason,
  type WatchSource,
} from '@tvseri.es/schemas';
import { type AllOut, hasAiredAt } from '../series/aired';
import {
  airedEpisodesAt,
  allOutSeasonsAt,
  progressAt,
} from '../series/airedAt';
import { lastWatchOf } from '../series/lastWatch';
import type { ShowProgress } from '../series/progress';
import { isSnoozed } from '../series/snoozed';
import { isOver } from '../series/status';
import { waitingSeason } from '../series/wait';
import { DAY_MS } from '../time/utc';

export type WatchedEpisode = Readonly<{
  seasonNumber: number;
  episodeNumber: number;
  watchedAt: number;
  dateUnknown?: boolean;
  source?: WatchSource;
}>;

export type ShowInput = Readonly<{
  facts: SeriesFacts;
  watched: ReadonlyArray<WatchedEpisode>;
  prefs: Pick<SeriesPrefs, 'skipped' | 'paused' | 'pausedAt'> &
    Partial<Pick<SeriesPrefs, 'snoozedUntil' | 'waitSeason'>>;
  /** Episode runtimes (`getSeriesRuntimes`); absent: the series' average */
  runtimes?: SeriesRuntimes;
}>;

export type EpisodeRef = Readonly<{ season: number; episode: number }>;

export const codeOf = (episode: EpisodeRef) =>
  episodeCode({ episodeNumber: episode.episode, seasonNumber: episode.season });

export type ShowState = Readonly<{
  facts: SeriesFacts;
  /** Episode runtimes by season (index = episode − 1, 0 unknown); may be empty */
  runtimes: SeriesRuntimes;
  /** Aired regular episodes per season */
  aired: Readonly<Record<number, number>>;
  /** The seasons that are all out (`allOutOf`, the one rule), since when */
  allOut: ReadonlyMap<number, AllOut>;
  /** The show's progress by the shared rule (`showProgress`) */
  progress: ShowProgress;
  /** Aired, not watched, not skipped; in order */
  unwatched: ReadonlyArray<EpisodeRef>;
  /** Aired regular episodes watched, per season */
  watchedPerSeason: ReadonlyMap<number, number>;
  /** The next episode to watch (`showProgress`'s `nextUp`): null exactly when nothing aired is open */
  nextUp: EpisodeRef | null;
  /**
   * The latest regular episode to have aired (by the aired rule), and when:
   * null when TMDB's last or next aired episode isn't that one (a special,
   * or one stuck in an earlier season), as the facts hold no other date
   */
  latest: (EpisodeRef & Readonly<{ airDate: string }>) | null;
  /** The last watch's episode and date (`lastWatchOf`, the one rule) */
  lastWatched: EpisodeRef | null;
  lastWatchedAt: number | null;
  lastWatchedSource: WatchSource | null;
  paused: SeriesPrefs['paused'];
  pausedAt: number | null;
  /** Snoozed at the time it was read (`isSnoozed`): set aside, not asked about */
  snoozed: boolean;
  /** Wait to binge while it holds (`waitingSeason`), else null */
  waiting: WaitSeason | null;
  /**
   * The binge day of `bingeSeasonOf`'s season (the one waited for, else
   * Up next's airing one), read only for those (the overview attaches it,
   * as the runtimes); absent until then, null when there is none or the
   * read failed
   */
  binge?: BingeDay | null;
  /**
   * A season waited for came out in full: which, the day it did and that
   * day's end (ms), so Up next brings it back first that day (its tile says
   * so) and Paused counts from it
   */
  waited: Readonly<{ season: number; day: string; until: number }> | null;
}>;

export const analyzeShow = (input: ShowInput, now: number): ShowState => {
  const { facts, prefs } = input;
  const aired = airedEpisodesAt(facts, now).bySeason;
  const regular = input.watched.filter((item) => item.seasonNumber > 0);
  const progress = progressAt(
    facts,
    {
      skipped: prefs.skipped,
      watched: regular.map((item) => episodeCode(item)),
    },
    now,
  );
  // What you haven't seen comes first; watched and skipped are both marks.
  const unwatched = progress.open.map((ref) => ({
    episode: ref.episodeNumber,
    season: ref.seasonNumber,
  }));

  const lastWatch = lastWatchOf(input.watched);
  const nextUp = progress.nextUp
    ? {
        episode: progress.nextUp.episodeNumber,
        season: progress.nextUp.seasonNumber,
      }
    : null;

  const watchedPerSeason = new Map(
    progress.seasons.map((season) => [season.seasonNumber, season.watched]),
  );

  const next = facts.nextEpisodeToAir;
  const last = facts.lastEpisodeToAir;
  const latestSource = next && hasAiredAt(next.airDate, now) ? next : last;
  const latestAired = progress.aired.at(-1);
  const latestDated =
    latestSource &&
    latestAired &&
    latestSource.seasonNumber === latestAired.seasonNumber &&
    latestSource.episodeNumber === latestAired.episodeNumber
      ? latestSource
      : null;

  const allOut = allOutSeasonsAt(facts, now);

  const wait = prefs.waitSeason ?? null;
  const waiting = waitingSeason(wait, {
    isAllOut: (season) => allOut.has(season),
    over: isOver(facts),
  });
  // The day a season waited for came out in full (not known when it was
  // before what the facts date: no day to count from)
  const waitedDay =
    wait && !waiting ? allOut.get(wait.season)?.since : undefined;

  return {
    aired,
    allOut,
    facts,
    lastWatched: lastWatch && {
      episode: lastWatch.episodeNumber,
      season: lastWatch.seasonNumber,
    },
    lastWatchedAt: lastWatch?.watchedAt ?? null,
    lastWatchedSource: lastWatch?.source ?? null,
    latest: latestDated
      ? {
          airDate: latestDated.airDate,
          episode: latestDated.episodeNumber,
          season: latestDated.seasonNumber,
        }
      : null,
    nextUp,
    paused: prefs.paused,
    pausedAt: prefs.pausedAt,
    progress,
    runtimes: input.runtimes ?? {},
    snoozed: isSnoozed(prefs, now),
    unwatched,
    waited:
      wait && waitedDay
        ? {
            day: waitedDay,
            season: wait.season,
            until: Date.parse(waitedDay) + DAY_MS - 1,
          }
        : null,
    waiting,
    watchedPerSeason,
  };
};

/**
 * The season whose binge day the overview reads: the one waited for, else
 * Up next's when it is the season airing (TMDB's next episode is in it)
 */
export const bingeSeasonOf = (state: ShowState): number | null => {
  if (state.waiting) {
    return state.waiting.season;
  }
  const next = state.facts.nextEpisodeToAir;
  return state.nextUp && next?.seasonNumber === state.nextUp.season
    ? state.nextUp.season
    : null;
};
