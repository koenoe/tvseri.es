import type { SeriesRuntimes } from '@tvseri.es/schemas';

import { episodeNumbersOf } from '../series/episodeNumbers';

export type EpisodeNumbers = Readonly<{ season: number; episode: number }>;

const seasonMean = (minutes: ReadonlyArray<number> | undefined) => {
  const known = (minutes ?? []).filter((value) => value > 0);
  return known.length > 0
    ? Math.round(known.reduce((sum, value) => sum + value, 0) / known.length)
    : null;
};

/**
 * The one rule every "time left" uses (Home's In progress, the profile, the
 * Library, the show page): the episode's own runtime; else its season's mean
 * known runtime; else the series' average; null when none is known. A runtime
 * of 0 is "unknown", never a length.
 */
export function episodeMinutes(
  runtimes: SeriesRuntimes | undefined,
  { episode, season }: EpisodeNumbers,
  seriesAverage: number | null,
): number | null {
  const minutes = runtimes?.[season];
  const own = minutes?.[episode - 1] ?? 0;
  if (own > 0) {
    return own;
  }
  const fallback = seasonMean(minutes) ?? seriesAverage;
  return fallback !== null && fallback > 0 ? fallback : null;
}

/**
 * The sum of their real runtimes (`episodeMinutes`), never one runtime × the
 * count. 0 for no episodes; null when any is unknown: say nothing rather than a
 * wrong total.
 */
export function minutesFor(
  episodes: ReadonlyArray<EpisodeNumbers>,
  runtimes: SeriesRuntimes | undefined,
  seriesAverage: number | null,
): number | null {
  let total = 0;
  for (const episode of episodes) {
    const minutes = episodeMinutes(runtimes, episode, seriesAverage);
    if (minutes === null) {
      return null;
    }
    total += minutes;
  }
  return total;
}

/**
 * Fill unknown runtimes only for real episodes. A client can sum the time left again
 * after a mark without the series' runtimes. Indexed by episode number − 1
 * like `SeriesRuntimes`, so a season that starts later leads with zeros.
 */
export function resolveSeasonMinutes(
  runtimes: SeriesRuntimes | undefined,
  season: number,
  count: number,
  seriesAverage: number | null,
  firstEpisodeNumber = 1,
  episodeNumbers?: ReadonlyArray<number>,
): number[] {
  const numbers = episodeNumbersOf(
    { episodeNumbers, firstEpisodeNumber },
    count,
  );
  const minutes = Array<number>(
    numbers.at(-1) ?? Math.max(0, firstEpisodeNumber - 1),
  ).fill(0);
  for (const episode of numbers) {
    minutes[episode - 1] =
      episodeMinutes(runtimes, { episode, season }, seriesAverage) ?? 0;
  }
  return minutes;
}
