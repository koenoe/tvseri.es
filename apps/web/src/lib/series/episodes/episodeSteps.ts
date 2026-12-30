import type { EpisodeRef } from '@tvseri.es/schemas';
import {
  type EpisodeNumbering,
  episodeNumberAt,
  episodePosition,
  firstEpisodeOf,
} from '@tvseri.es/utils';

type StepSeason = EpisodeNumbering &
  Readonly<{
    seasonNumber: number;
    episodeCount: number;
    /** Aired; can run past `episodeCount` while TMDB's count lags. */
    airedEpisodeCount?: number;
  }>;

/** The season's episodes the modal knows: announced or aired, whichever is more */
const countOf = (season: StepSeason) =>
  Math.max(season.episodeCount, season.airedEpisodeCount ?? 0);

const lastOf = (season: StepSeason) => episodeNumberAt(season, countOf(season));

/**
 * The modal's ‹ ›: the episode before or after `ref` across seasons, or null
 * at the show's first and last episode. Regular
 * seasons step into each other in order; specials (season 0) step only
 * among themselves, so ‹ on S1E1 never lands in the specials. A listing skips missing numbers.
 * Otherwise the announced or aired count gives the range.
 */
export function stepEpisode(
  seasons: ReadonlyArray<StepSeason>,
  ref: EpisodeRef,
  direction: -1 | 1,
): EpisodeRef | null {
  const isSpecial = ref.seasonNumber === 0;
  const run = seasons
    .filter(
      (season) =>
        countOf(season) > 0 && (season.seasonNumber === 0) === isSpecial,
    )
    .sort((a, b) => a.seasonNumber - b.seasonNumber);
  const at = run.findIndex(
    (season) => season.seasonNumber === ref.seasonNumber,
  );
  const current = run[at];
  if (!current) {
    return null;
  }
  const position = episodePosition(current, ref.episodeNumber) + direction;
  if (position >= 1 && position <= countOf(current)) {
    return {
      episodeNumber: episodeNumberAt(current, position),
      seasonNumber: ref.seasonNumber,
    };
  }
  const neighbour = run[at + direction];
  if (!neighbour) {
    return null;
  }
  return {
    episodeNumber:
      direction === 1 ? firstEpisodeOf(neighbour) : lastOf(neighbour),
    seasonNumber: neighbour.seasonNumber,
  };
}

/**
 * "Episode 5 of 10". A season TMDB numbers on from the last says "Episode
 * 33" alone: "of 21" would contradict the number.
 */
export function positionLabel(
  seasons: ReadonlyArray<StepSeason>,
  ref: EpisodeRef,
): string {
  const season = seasons.find((s) => s.seasonNumber === ref.seasonNumber);
  return season &&
    !season.episodeNumbers &&
    firstEpisodeOf(season) === 1 &&
    season.episodeCount >= ref.episodeNumber
    ? `Episode ${ref.episodeNumber} of ${season.episodeCount}`
    : `Episode ${ref.episodeNumber}`;
}

/**
 * Is `ref` an episode of the show as the page knows it (its seasons'
 * counts)? A stale or made-up `?episode=` (`episode=99` of a
 * five-episode season) is not: no modal opens for it, nothing waits on the
 * API's 404.
 */
export function isKnownEpisode(
  seasons: ReadonlyArray<StepSeason>,
  ref: EpisodeRef,
): boolean {
  const season = seasons.find((item) => item.seasonNumber === ref.seasonNumber);
  return (
    season !== undefined &&
    (!season.episodeNumbers ||
      season.episodeNumbers.includes(ref.episodeNumber)) &&
    ref.episodeNumber >= firstEpisodeOf(season) &&
    ref.episodeNumber <= lastOf(season)
  );
}
