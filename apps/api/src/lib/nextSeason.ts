import type { NextSeasonOutlook, TvSeries } from '@tvseri.es/schemas';
import {
  firstSeasonAfter,
  isOver,
  type ReturnOutlook,
  returnOutlook,
  todayUtc,
} from '@tvseri.es/utils';

/** What a renewal is read from: the series facts, or a show's own details */
type RenewalFacts = Readonly<{
  lastEpisodeToAir: Readonly<{ seasonNumber: number }> | null;
  networks: ReadonlyArray<Readonly<{ id: number; name: string }>>;
  /** Regular seasons with episodes; `airDate` '' when undated */
  seasons: ReadonlyArray<
    Readonly<{ airDate: string; episodeCount: number; seasonNumber: number }>
  >;
}>;

export type Renewal = Readonly<{
  /** The coming season's episodes, when TMDB lists it without a date that has passed */
  listedEpisodes?: number;
  /** The coming season (S03) */
  nextSeason: number;
  /** When it is probably back; null before a season has started */
  outlook: ReturnOutlook | null;
}>;

/**
 * A returning show without a dated next episode: the season that is coming
 * (an announced unaired one, else the one after the last aired), what TMDB
 * lists of it, and when it is probably back. The last aired is the later of
 * TMDB's last episode's season and the last season that has started: a
 * special as TMDB's last episode leaves the facts without one.
 */
export const renewalOf = (facts: RenewalFacts, now: number): Renewal => {
  const today = todayUtc(now);
  const lastSeason = Math.max(
    facts.lastEpisodeToAir?.seasonNumber ?? 0,
    ...facts.seasons
      .filter((season) => season.airDate && season.airDate <= today)
      .map((season) => season.seasonNumber),
  );
  const nextSeason =
    firstSeasonAfter(
      facts.seasons.map((season) => season.seasonNumber),
      lastSeason,
    ) ?? lastSeason + 1;
  // Only seasons with episodes are listed: a listed one has them, and no
  // date that has passed
  const listed = facts.seasons.find(
    (season) => season.seasonNumber === nextSeason,
  );
  const listedEpisodes =
    listed && (!listed.airDate || listed.airDate > today)
      ? listed.episodeCount
      : undefined;
  return {
    ...(listedEpisodes && { listedEpisodes }),
    nextSeason,
    outlook: returnOutlook(
      {
        listedEpisodes,
        network: facts.networks[0],
        premieres: facts.seasons.map((season) => season.airDate),
      },
      now,
    ),
  };
};

/**
 * The show page's Next season (Information, the Remote's big key): a
 * returning show with no dated next episode and a season that has started.
 * The same rule and estimate as the calendar's No date yet.
 */
export const nextSeasonOutlook = (
  series: Pick<
    TvSeries,
    'lastEpisodeToAir' | 'network' | 'nextEpisodeToAir' | 'seasons' | 'status'
  >,
  now: number,
): NextSeasonOutlook | undefined => {
  if (isOver(series) || series.nextEpisodeToAir?.airDate) {
    return undefined;
  }
  const { nextSeason, outlook } = renewalOf(
    {
      lastEpisodeToAir: series.lastEpisodeToAir ?? null,
      networks: series.network ? [series.network] : [],
      seasons: (series.seasons ?? []).map((season) => ({
        airDate: season.airDate.slice(0, 10),
        episodeCount: season.numberOfEpisodes ?? 0,
        seasonNumber: season.seasonNumber,
      })),
    },
    now,
  );
  if (!outlook) {
    return undefined;
  }
  return { ...outlook, season: nextSeason };
};
