import {
  type EpisodeCode,
  episodeCode,
  parseEpisodeCode,
  type StoppedAt,
} from '@tvseri.es/schemas';
import { episodeNumberAt } from './episodeNumbers';

/**
 * Stopped, the one rule for every place that reads it (the overview's
 * blocks, Coming up and the calendar, the Library, Your circle, the taste
 * match, the Remote)
 */
export const isStopped = (
  prefs: Readonly<{ paused?: string | null }> | null | undefined,
): boolean => prefs?.paused === 'stop';

type StoppedPrefs = Readonly<{
  paused?: string | null;
  pausedAt?: number | null;
  stoppedAt?: StoppedAt | null;
}>;

type LastWatch = Readonly<{
  seasonNumber: number;
  episodeNumber: number;
  watchedAt: number | null;
}>;

/**
 * Where a stopped show stopped: as recorded at the press, else (stopped
 * with nothing regular watched, watched since by an import, which doesn't
 * end a stop) its last watch (`lastWatchOf`) and that watch's month, or
 * when it was stopped for an undated one. null when it isn't stopped,
 * whatever place an earlier stop left, or when nothing regular is watched.
 */
export const stoppedAtOf = (
  prefs: StoppedPrefs | null | undefined,
  last: LastWatch | null,
): StoppedAt | null => {
  if (!isStopped(prefs)) return null;
  if (prefs?.stoppedAt) return prefs.stoppedAt;
  return last
    ? {
        at: last.watchedAt ?? prefs?.pausedAt ?? 0,
        code: episodeCode(last),
      }
    : null;
};

/**
 * The season a stop names ("stopped after S1" at the season's last
 * episode, "stopped in S2" mid-season, or when its length is unknown)
 */
export const stoppedSeason = (
  code: EpisodeCode,
  seasons: ReadonlyArray<
    Readonly<{
      seasonNumber: number;
      episodeCount: number;
      episodeNumbers?: ReadonlyArray<number>;
      /** Absent means 1 (`SeriesFacts.seasons`) */
      firstEpisodeNumber?: number;
    }>
  >,
): Readonly<{ after: boolean; season: number }> => {
  const { episodeNumber, seasonNumber } = parseEpisodeCode(code)!;
  const season = seasons.find((known) => known.seasonNumber === seasonNumber);
  const last =
    season && season.episodeCount > 0
      ? episodeNumberAt(season, season.episodeCount)
      : null;
  return {
    after: last !== null && episodeNumber >= last,
    season: seasonNumber,
  };
};
