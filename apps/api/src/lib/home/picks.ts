import { CACHE_LIFE } from '@tvseri.es/constants';
import type {
  BecauseYouWatched,
  Keyword,
  LibraryIds,
  MoreGenre,
  PickItem,
  TvSeries,
} from '@tvseri.es/schemas';
import { rotationIndex } from '@tvseri.es/utils';
import { getShow } from '@/lib/catalogue';
import { readThrough, readThroughMany } from '@/lib/db/cache/readThrough';
import { fetchDiscoverTvSeries } from '@/lib/tmdb/discover';
import { fetchGenresForTvSeries } from '@/lib/tmdb/reference';
import { fetchTvSeriesForPicks } from '@/lib/tmdb/series';
import { withTitleTreatment } from './artwork';
import { isDrawablePick, withGenreNames } from './pickItems';

const SHARED_TTL = 7 * 86400;
const GENRES_TTL = 30 * 86400;
const GENRE_SAMPLE = 8;
const GENRES_CONCURRENCY = 8;

type Candidates = Readonly<{
  items: ReadonlyArray<PickItem>;
  title: string;
}>;

/** Keywords that read badly as a reason ("Rape, like …") */
const UNFIT_KEYWORD =
  /\b(rape|sexual (abuse|assault)|child abuse|suicide|self[- ]harm)\b/i;

/** The show's first keyword that reads well in "<keyword>, like <show>" */
export const pickReasonKeyword = (
  keywords: ReadonlyArray<Keyword>,
): Keyword | undefined =>
  keywords.find((keyword) => !UNFIT_KEYWORD.test(keyword.name));

/**
 * What "Because you watched <show>" is made of, the same for every viewer
 * (so cached for 7 days in the Cache table): the show's recommendations plus
 * one discover by its top keyword and one by its network. 3 TMDB calls cold.
 */
const fetchCandidates = async (
  sourceId: number,
): Promise<Candidates | undefined> => {
  // Built without TMDB's genre list, the picks lose every genre name: an
  // answer for this request, not one to keep for the week
  let genresFailed = false;
  return readThrough<Candidates | undefined>(
    `home:because:v4:${sourceId}`,
    // An unknown show is not stored
    (candidates) => (candidates && !genresFailed ? SHARED_TTL : false),
    async () => {
      const source = await fetchTvSeriesForPicks(sourceId);
      if (!source) {
        return undefined;
      }

      const keyword = pickReasonKeyword(source.keywords);
      const network = source.series.network;
      const [byKeyword, byNetwork, genres] = await Promise.all([
        keyword
          ? fetchDiscoverTvSeries({
              sort_by: 'vote_average.desc',
              'vote_count.gte': 300,
              with_keywords: String(keyword.id),
            })
          : undefined,
        network
          ? fetchDiscoverTvSeries({
              sort_by: 'vote_average.desc',
              'vote_count.gte': 300,
              with_networks: network.id,
            })
          : undefined,
        fetchGenresForTvSeries().catch(() => {
          genresFailed = true;
          return [];
        }),
      ]);
      const named = (series: TvSeries) => withGenreNames(series, genres);

      const lanes: ReadonlyArray<ReadonlyArray<PickItem>> = [
        (byKeyword?.items ?? []).map((series) => ({
          reason: { kind: 'keyword', label: keyword?.name ?? '' },
          series: named(series),
        })),
        (byNetwork?.items ?? []).map((series) => ({
          reason: { kind: 'network', label: network?.name ?? '' },
          series: named(series),
        })),
        source.recommendations.map((series) => ({
          reason: { kind: 'recommendation', label: '' },
          series: named(series),
        })),
      ];

      // Interleave the lanes so no single reason takes the row
      const items: PickItem[] = [];
      const seen = new Set<number>([sourceId]);
      for (let i = 0; i < 20; i++) {
        for (const lane of lanes) {
          const item = lane[i];
          if (
            item?.series.posterPath &&
            isDrawablePick(item) &&
            !seen.has(item.series.id)
          ) {
            seen.add(item.series.id);
            items.push(item);
          }
        }
      }

      return { items, title: source.series.title };
    },
  );
};

const inLibrary = (ids: LibraryIds) =>
  new Set([
    ...ids.favorites,
    ...ids.inProgress,
    ...ids.watched,
    ...ids.watchlist,
  ]);

/** One show of `pool` by a date-pure rotation, and shows like it not in `owned` */
const picksLike = async (
  pool: ReadonlyArray<number>,
  from: NonNullable<BecauseYouWatched['source']>['from'],
  date: string,
  owned: ReadonlySet<number>,
): Promise<BecauseYouWatched> => {
  const id = pool[rotationIndex(date, pool.length, 'because')];
  const candidates = id === undefined ? undefined : await fetchCandidates(id);
  if (id === undefined || !candidates) {
    return { items: [], source: null };
  }
  return {
    // every candidate, not a row's worth: the web row skips what the rows
    // above it draw and draws further down this list to keep its count
    items: candidates.items.filter((item) => !owned.has(item.series.id)),
    source: { from, id, title: candidates.title },
  };
};

/** Shows like one of the viewer's favourites; without one, like a show they finished */
export const becauseYouWatched = async (
  ids: LibraryIds,
  date: string,
): Promise<BecauseYouWatched> => {
  const owned = inLibrary(ids);
  const favourite = await picksLike(ids.favorites, 'favorite', date, owned);
  return favourite.source
    ? favourite
    : picksLike(ids.watched, 'watched', date, owned);
};

/** Genre ids per show, cached 30 days each: what a show is about doesn't move */
const genreIdsOf = async (
  ids: ReadonlyArray<number>,
): Promise<ReadonlyArray<ReadonlyArray<number>>> => {
  const genreIds = await readThroughMany<
    number,
    ReadonlyArray<number> | undefined
  >(ids, {
    concurrency: GENRES_CONCURRENCY,
    failures: 'tolerate',
    key: (id) => `home:genres:v1:${id}`,
    load: async (id) => (await getShow(id))?.genres.map((genre) => genre.id),
    // A show TMDB doesn't know is asked again next time
    ttl: (value) => (value ? GENRES_TTL : false),
  });
  return ids.map((id) => genreIds.get(id) ?? []);
};

/**
 * A genre's most popular shows (one discover page) with their logos (its
 * backdrop tiles draw the title treatment), the same for everyone: stored
 * for a day, so More {genre} costs no TMDB call per view
 */
const discoverGenre = (genreId: number) =>
  readThrough(
    `discover-genre:v2:${genreId}`,
    CACHE_LIFE.short.sMaxAge,
    async () => {
      const { items } = await fetchDiscoverTvSeries({
        sort_by: 'popularity.desc',
        'vote_count.gte': 200,
        with_genres: String(genreId),
      });
      // The logo is optional (`withTitleTreatment` never throws): without
      // one the tile writes the title
      return { items: await Promise.all(items.map(withTitleTreatment)) };
    },
  );

/** The genre most of the watchlist leans to, and its best shows minus the library */
export const moreGenre = async (ids: LibraryIds): Promise<MoreGenre> => {
  const sample = ids.watchlist.slice(-GENRE_SAMPLE);
  const counts = new Map<number, number>();
  for (const genreIds of await genreIdsOf(sample)) {
    for (const genreId of genreIds) {
      counts.set(genreId, (counts.get(genreId) ?? 0) + 1);
    }
  }

  const [top] = [...counts].sort((a, b) => b[1] - a[1] || a[0] - b[0]);
  if (!top) {
    return { genre: null, items: [], share: { matching: 0, sampled: 0 } };
  }

  const [genres, discovered] = await Promise.all([
    fetchGenresForTvSeries(),
    discoverGenre(top[0]),
  ]);

  const owned = inLibrary(ids);
  const items: ReadonlyArray<TvSeries> = discovered.items
    // every drawable show, not a row's worth: the web row skips what the rows
    // above it draw and reads on down this list to keep its count (home-18)
    .filter(
      (series) =>
        !!series.posterPath && !!series.title.trim() && !owned.has(series.id),
    );

  return {
    genre: {
      id: top[0],
      name: genres.find((genre) => genre.id === top[0])?.name ?? '',
    },
    items,
    share: { matching: top[1], sampled: sample.length },
  };
};
