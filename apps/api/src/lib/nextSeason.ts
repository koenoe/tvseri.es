import type {
  NextSeasonOutlook,
  ReturnOutlook,
  SeriesFacts,
  TvSeries,
} from '@tvseri.es/schemas';
import {
  comingSeasonOf,
  isOver,
  returnOutlook,
  todayUtc,
} from '@tvseri.es/utils';

import { airedEpisodesAt } from '@/lib/seriesFacts/aired';

/** A regular season with episodes, as both the facts and a show's details have it */
type SeasonFact = Readonly<{
  /** YYYY-MM-DD, '' when undated */
  airDate: string;
  aired: number;
  episodes: number;
  firstEpisodeNumber?: number;
  seasonNumber: number;
}>;

type RenewalFacts = Readonly<{
  networks: ReadonlyArray<Readonly<{ id: number; name: string }>>;
  seasons: ReadonlyArray<SeasonFact>;
}>;

/**
 * What a returning show with no episode to air yet is waiting for: the
 * coming season (`comingSeasonOf`) with the date TMDB has for it, or, with
 * none, when it is probably back. A known date always beats a guess. The
 * rest of a split season gets no guess: the premieres say when seasons
 * start, not when one resumes.
 */
export type Renewal = Readonly<{ season: number }> &
  (
    | Readonly<{ date: string; episode: number }>
    | (ReturnOutlook &
        Readonly<{
          /** The coming season's episodes, when TMDB lists it without a date */
          listedEpisodes?: number;
          resumes: boolean;
        }>)
  );

const renewalOf = (facts: RenewalFacts, now: number): Renewal | null => {
  const today = todayUtc(now);
  const coming = comingSeasonOf(
    facts.seasons.map((season) => ({
      aired: season.aired,
      episodes: season.episodes,
      seasonNumber: season.seasonNumber,
      // the aired count stays 0 when TMDB's last episode is a special
      started:
        season.aired > 0 || (!!season.airDate && season.airDate <= today),
    })),
  );
  if (!coming) return null;
  const { season } = coming;
  if (coming.resumes) {
    return { estimate: null, resumes: true, season };
  }
  const listed = coming.listed
    ? facts.seasons.find((candidate) => candidate.seasonNumber === season)
    : undefined;
  if (listed?.airDate && listed.airDate > today) {
    return {
      date: listed.airDate,
      episode: listed.firstEpisodeNumber ?? 1,
      season,
    };
  }
  const listedEpisodes = listed?.episodes;
  const outlook = returnOutlook(
    {
      listedEpisodes,
      network: facts.networks[0],
      premieres: facts.seasons.map((candidate) => candidate.airDate),
    },
    now,
  );
  return {
    ...(outlook ?? { estimate: null }),
    ...(listedEpisodes && { listedEpisodes }),
    resumes: false,
    season,
  };
};

/** A show the viewer finished, from the cached facts (the calendar's No date yet) */
export const renewalOfFacts = (
  facts: SeriesFacts,
  now: number,
): Renewal | null => {
  const { bySeason } = airedEpisodesAt(facts, now);
  return renewalOf(
    {
      networks: facts.networks,
      seasons: facts.seasons.map((season) => ({
        airDate: season.airDate,
        aired: bySeason[season.seasonNumber] ?? 0,
        episodes: season.episodeCount,
        ...(season.firstEpisodeNumber && {
          firstEpisodeNumber: season.firstEpisodeNumber,
        }),
        seasonNumber: season.seasonNumber,
      })),
    },
    now,
  );
};

/**
 * The show page's Next season (Information, the Remote's big key), the same
 * rule as the calendar's: for a returning show, the date of its coming
 * season's premiere once TMDB has one, else when it is probably back. None
 * while a season is airing, for the rest of a split season, or before any
 * season has started.
 */
export const nextSeasonOutlook = (
  series: Pick<TvSeries, 'network' | 'nextEpisodeToAir' | 'seasons' | 'status'>,
  now: number,
): NextSeasonOutlook | undefined => {
  if (isOver(series)) return undefined;
  const renewal = renewalOf(
    {
      networks: series.network ? [series.network] : [],
      seasons: (series.seasons ?? []).map((season) => ({
        airDate: season.airDate.slice(0, 10),
        aired: season.numberOfAiredEpisodes ?? 0,
        episodes: season.numberOfEpisodes ?? 0,
        seasonNumber: season.seasonNumber,
      })),
    },
    now,
  );
  if (!renewal) return undefined;
  const next = series.nextEpisodeToAir;
  if (next?.airDate) {
    // a dated next episode: the coming season's premiere, or one mid-season
    return next.seasonNumber === renewal.season &&
      !('resumes' in renewal && renewal.resumes)
      ? { date: next.airDate.slice(0, 10), season: renewal.season }
      : undefined;
  }
  if ('date' in renewal) {
    return { date: renewal.date, season: renewal.season };
  }
  if (renewal.resumes) return undefined;
  return {
    estimate: renewal.estimate,
    ...(renewal.irregular && { irregular: renewal.irregular }),
    season: renewal.season,
  };
};
