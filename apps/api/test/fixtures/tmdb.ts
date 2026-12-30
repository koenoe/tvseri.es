import { onTmdb } from '../fakeHttp';

type FakeSeason = Readonly<{
  episodes: number;
  numbers?: ReadonlyArray<number>;
  /** First air date (YYYY-MM-DD); episodes air a week apart */
  airDate: string;
  /** Episodes after this many haven't aired yet */
  aired?: number;
  runtime?: number;
  /** Per-episode runtimes (index = episode − 1), else `runtime` for all */
  runtimes?: ReadonlyArray<number>;
  /** TMDB marks its last episode the finale (`episode_type`) */
  finale?: boolean;
}>;

type FakeShow = Readonly<{
  id: number;
  name?: string;
  status?: string;
  /** Season 1, 2... (index + 1); a season 0 of specials with `specials` */
  seasons: ReadonlyArray<FakeSeason>;
  specials?: FakeSeason;
  /**
   * TMDB numbers the episodes on across seasons (Naruto Shippuden: S2 is
   * E33…E53), regular seasons only
   */
  numberedOn?: boolean;
  extra?: Record<string, unknown>;
  /** The first regular season's number (TMDB numbers some by year: 2014) */
  firstSeason?: number;
}>;

const addDays = (date: string, days: number) =>
  new Date(new Date(`${date}T00:00:00Z`).getTime() + days * 86_400_000)
    .toISOString()
    .slice(0, 10);

const episodeAt = (season: FakeSeason, first: number, index: number) =>
  season.numbers?.[index] ?? first + index;

const episodesOf = (
  showId: number,
  seasonNumber: number,
  season: FakeSeason,
  first: number,
) =>
  Array.from({ length: season.episodes }, (_, index) => {
    const number = episodeAt(season, first, index);
    return {
      air_date:
        index < (season.aired ?? season.episodes)
          ? addDays(season.airDate, index * 7)
          : addDays('2099-01-01', index),
      episode_number: number,
      ...(season.finale &&
        index === season.episodes - 1 && { episode_type: 'finale' }),
      id: showId * 10_000 + seasonNumber * 100 + number,
      name: `Episode ${number}`,
      overview: '',
      runtime: season.runtimes?.[index] ?? season.runtime ?? 30,
      season_number: seasonNumber,
      still_path: `/still-${seasonNumber}-${number}.jpg`,
    };
  });

/**
 * Registers a show on the fake TMDB: /tv/:id, every season and episode.
 * Returns the raw TMDB series object.
 */
export const fakeShow = ({
  extra,
  firstSeason = 1,
  id,
  name = `Show ${id}`,
  numberedOn = false,
  seasons,
  specials,
  status = 'Ended',
}: FakeShow) => {
  const all = [
    ...(specials ? [[0, specials] as const] : []),
    ...seasons.map((season, index) => [firstSeason + index, season] as const),
  ];
  const firstOf = (seasonNumber: number) =>
    numberedOn && seasonNumber > 0
      ? 1 +
        seasons
          .slice(0, seasonNumber - firstSeason)
          .reduce((sum, season) => sum + season.episodes, 0)
      : 1;
  const lastAired = [...seasons.entries()]
    .reverse()
    .find(([, season]) => (season.aired ?? season.episodes) > 0);
  const series = {
    // The API always appends external_ids to /tv/:id
    external_ids: { imdb_id: null },
    first_air_date: seasons[0]?.airDate,
    genres: [{ id: 18, name: 'Drama' }],
    id,
    last_episode_to_air: lastAired
      ? {
          air_date: addDays(
            lastAired[1].airDate,
            ((lastAired[1].aired ?? lastAired[1].episodes) - 1) * 7,
          ),
          episode_number: episodeAt(
            lastAired[1],
            firstOf(firstSeason + lastAired[0]),
            (lastAired[1].aired ?? lastAired[1].episodes) - 1,
          ),
          ...(lastAired[1].finale &&
            (lastAired[1].aired ?? lastAired[1].episodes) ===
              lastAired[1].episodes && { episode_type: 'finale' }),
          id: 1,
          name: 'Last',
          season_number: firstSeason + lastAired[0],
        }
      : null,
    name,
    next_episode_to_air: null,
    number_of_episodes: seasons.reduce(
      (sum, season) => sum + season.episodes,
      0,
    ),
    number_of_seasons: seasons.length,
    poster_path: `/poster-${id}.jpg`,
    seasons: all.map(([seasonNumber, season]) => ({
      air_date: season.airDate,
      episode_count: season.episodes,
      id: id * 100 + seasonNumber,
      name: seasonNumber === 0 ? 'Specials' : `Season ${seasonNumber}`,
      overview: '',
      season_number: seasonNumber,
    })),
    status,
    ...extra,
  };
  // `append_to_response=season/N` answers each season under its own key
  onTmdb(`/tv/${id}`, {
    ...series,
    ...Object.fromEntries(
      all.map(([seasonNumber, season]) => [
        `season/${seasonNumber}`,
        {
          episodes: episodesOf(id, seasonNumber, season, firstOf(seasonNumber)),
        },
      ]),
    ),
  });
  for (const [seasonNumber, season] of all) {
    const episodes = episodesOf(
      id,
      seasonNumber,
      season,
      firstOf(seasonNumber),
    );
    onTmdb(`/tv/${id}/season/${seasonNumber}`, {
      air_date: season.airDate,
      episodes,
      id: id * 100 + seasonNumber,
      name: `Season ${seasonNumber}`,
      overview: '',
      season_number: seasonNumber,
    });
    for (const episode of episodes) {
      onTmdb(
        `/tv/${id}/season/${seasonNumber}/episode/${episode.episode_number}`,
        episode,
      );
    }
  }
  return series;
};

/**
 * TMDB's list of every TV streaming service (no region): the names and
 * logos a write stores for a service by id (`providersForWrite`)
 */
export const fakeProviderCatalogue = (
  providers: ReadonlyArray<
    Readonly<{ id: number; logoPath?: string; name: string }>
  >,
) =>
  onTmdb(
    '/watch/providers/tv',
    {
      results: providers.map(({ id, logoPath = '', name }) => ({
        display_priority: 1,
        logo_path: logoPath,
        provider_id: id,
        provider_name: name,
      })),
    },
    { query: {} },
  );
