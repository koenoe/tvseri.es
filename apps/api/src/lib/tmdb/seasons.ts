import type {
  Episode,
  EpisodePerson,
  EpisodeStill,
  EpisodeWithCredits,
  Season,
  SeriesRuntimes,
  TmdbTvSeriesSeason,
} from '@tvseri.es/schemas';
import {
  buildPosterImageUrl,
  buildProfileImageUrl,
  chunk,
  hasAiredAt,
} from '@tvseri.es/utils';
import { tmdbFetch } from '@/lib/tmdb/client';
import { normalizeTvSeriesEpisode } from '@/lib/tmdb/helpers';
import { fetchRawTvSeries } from '@/lib/tmdb/series';

export async function fetchTvSeriesSeason(
  id: number,
  season: number,
): Promise<Season | undefined> {
  const response = await tmdbFetch(`/3/tv/${id}/season/${season}`);

  return response ? toSeason(response) : undefined;
}

/** TMDB answers at most 20 appended sub-requests per call. */
const APPEND_LIMIT = 20;

const fetchWithSeasons = (id: number, numbers: ReadonlyArray<number>) =>
  tmdbFetch(`/3/tv/${id}`, {
    append: numbers.map((number) => `season/${number}` as const),
  });

/**
 * As `fetchTvSeriesSeason`, in one `/tv/:id` call per 20 seasons. A season TMDB
 * doesn't list is absent; undefined for an unknown show.
 */
export async function fetchTvSeriesSeasons(
  id: number,
  seasonNumbers: ReadonlyArray<number>,
): Promise<ReadonlyMap<number, Season> | undefined> {
  const chunks = chunk([...new Set(seasonNumbers)], APPEND_LIMIT);
  const pages = await Promise.all(
    chunks.map((numbers) => fetchWithSeasons(id, numbers)),
  );
  if (pages.some((page) => !page)) {
    return undefined;
  }
  const seasons = new Map<number, Season>();
  for (const [index, numbers] of chunks.entries()) {
    for (const number of numbers) {
      const season = pages[index]?.[`season/${number}`];
      if (season) {
        seasons.set(
          number,
          toSeason({
            ...season,
            season_number: season.season_number ?? number,
          }),
        );
      }
    }
  }
  return seasons;
}

const toSeason = (response: TmdbTvSeriesSeason): Season => {
  const episodes = (response?.episodes ?? []).map((episode) =>
    normalizeTvSeriesEpisode(episode),
  );
  const numberOfEpisodes = episodes.length;
  const numberOfAiredEpisodes =
    episodes.filter((episode) => episode.hasAired).length ?? numberOfEpisodes;

  let airDate = '';
  if (response.air_date) {
    airDate = new Date(response.air_date).toISOString();
  } else {
    // No season air_date: the earliest aired episode's date
    const airedEpisodesWithDates = episodes.filter(
      (episode) => episode.hasAired && episode.airDate,
    );
    if (airedEpisodesWithDates.length > 0) {
      const earliestEpisode = airedEpisodesWithDates.reduce(
        (earliest, current) =>
          new Date(current.airDate) < new Date(earliest.airDate)
            ? current
            : earliest,
      );
      airDate = earliestEpisode.airDate;
    }
  }

  return {
    airDate,
    description: response.overview ?? '',
    episodes,
    hasAired: hasAiredAt(airDate, Date.now()),
    id: response.id,
    numberOfAiredEpisodes,
    numberOfEpisodes,
    seasonNumber: response.season_number,
    title: response.name as string,
  };
};

type AppendedSeasons = Readonly<
  Partial<
    Record<
      `season/${number}`,
      Readonly<{
        episodes?: ReadonlyArray<
          Readonly<{ episode_number: number; runtime?: number | null }>
        >;
      }>
    >
  >
>;

/**
 * The runtimes of the seasons a `/tv/:id` answer carries appended (0 where
 * TMDB has none), index = episode number − 1. A season it left out (one the
 * show doesn't have, or a sub-request TMDB dropped) is absent.
 */
const runtimesFrom = (
  page: AppendedSeasons | undefined,
  numbers: ReadonlyArray<number>,
) => {
  const runtimes: Record<number, number[]> = {};
  for (const number of numbers) {
    const episodes = page?.[`season/${number}`]?.episodes;
    if (!episodes) {
      continue;
    }
    const length = Math.max(
      0,
      ...episodes.map((episode) => episode.episode_number),
    );
    const minutes = Array.from({ length }, () => 0);
    for (const episode of episodes) {
      if (episode.episode_number > 0) {
        minutes[episode.episode_number - 1] = episode.runtime ?? 0;
      }
    }
    runtimes[number] = minutes;
  }
  return runtimes;
};

/**
 * Minutes (0 where TMDB has none) by season number, index = episode number − 1,
 * in one `/tv/:id` call per 20 seasons, not one per season. A season the answer
 * leaves out comes back empty: TMDB has none. A failed call fails the read, so
 * no partial answer is ever kept. Undefined for an unknown show.
 */
export async function fetchTvSeriesRuntimes(
  id: number,
  seasonNumbers: ReadonlyArray<number>,
): Promise<SeriesRuntimes | undefined> {
  const chunks = chunk([...new Set(seasonNumbers)], APPEND_LIMIT);
  const pages = await Promise.all(
    chunks.map((numbers) => fetchWithSeasons(id, numbers)),
  );
  if (pages.some((page) => !page)) {
    return undefined;
  }
  const runtimes: Record<number, number[]> = {};
  for (const [index, numbers] of chunks.entries()) {
    const found = runtimesFrom(pages[index], numbers);
    for (const number of numbers) {
      runtimes[number] = found[number] ?? [];
    }
  }
  return runtimes;
}

/** The seasons a first read appends blind: TMDB leaves out the ones a show lacks */
const FIRST_SEASONS = Array.from({ length: APPEND_LIMIT - 1 }, (_, i) => i + 1);

/**
 * Details (with external ids) and seasons 1…19's runtimes in one call, appended
 * blind: TMDB leaves out seasons a show lacks. `appended`: the seasons asked
 * for; none when TMDB refused and plain details answered. Undefined for an
 * unknown show.
 */
export async function fetchTvSeriesWithFirstSeasons(id: number) {
  const withSeasons = await tmdbFetch(`/3/tv/${id}`, {
    append: [
      'external_ids',
      ...FIRST_SEASONS.map((number) => `season/${number}` as const),
    ],
  });
  // Should TMDB ever refuse a call for a season the show lacks, the plain
  // details still tell an unknown show from a known one
  const series = withSeasons ?? (await fetchRawTvSeries(id));
  if (!series) {
    return undefined;
  }
  return withSeasons
    ? {
        appended: FIRST_SEASONS,
        runtimes: runtimesFrom(withSeasons, FIRST_SEASONS),
        series,
      }
    : { appended: [], runtimes: {}, series };
}

type TmdbEpisodePerson = Readonly<{
  character?: string;
  id: number;
  job?: string;
  name?: string;
  profile_path?: string | null;
}>;

const normalizeEpisodePeople = (
  people: ReadonlyArray<TmdbEpisodePerson> | undefined,
): ReadonlyArray<EpisodePerson> =>
  (people ?? []).map((person) => ({
    character: person.character ?? '',
    id: person.id,
    image: person.profile_path
      ? buildProfileImageUrl(person.profile_path, 'w138_and_h175_face')
      : '',
    job: person.job ?? '',
    name: person.name ?? '',
  }));

/** A season's poster (the season details carry it; the Season type doesn't) */
export async function fetchTvSeriesSeasonPoster(
  id: number,
  season: number,
): Promise<string | undefined> {
  const response = await tmdbFetch(`/3/tv/${id}/season/${season}`);

  return response?.poster_path
    ? buildPosterImageUrl(response.poster_path)
    : undefined;
}

export async function fetchTvSeriesEpisodeStills(
  id: number,
  season: number,
  episode: number,
): Promise<ReadonlyArray<EpisodeStill>> {
  const response = await tmdbFetch(
    `/3/tv/${id}/season/${season}/episode/${episode}/images`,
  );

  return (response?.stills ?? []).map((still) => ({
    aspectRatio: still.aspect_ratio,
    height: still.height,
    path: still.file_path,
    voteAverage: still.vote_average,
    voteCount: still.vote_count,
    width: still.width,
  }));
}

export async function fetchTvSeriesEpisode(
  id: number,
  season: number,
  episode: number,
): Promise<Episode | undefined> {
  const response = await tmdbFetch(
    `/3/tv/${id}/season/${season}/episode/${episode}`,
  );

  return response ? normalizeTvSeriesEpisode(response) : undefined;
}

export async function fetchTvSeriesEpisodeWithCredits(
  id: number,
  season: number,
  episode: number,
): Promise<EpisodeWithCredits | undefined> {
  const response = await tmdbFetch(
    `/3/tv/${id}/season/${season}/episode/${episode}`,
    { append: ['credits'] },
  );

  if (!response) {
    return undefined;
  }

  return {
    ...normalizeTvSeriesEpisode(response),
    credits: {
      crew: normalizeEpisodePeople(response.credits?.crew),
      guestStars: normalizeEpisodePeople(
        response.credits?.guest_stars ?? response.guest_stars,
      ),
    },
  };
}
