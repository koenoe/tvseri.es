import {
  type EpisodeForWatched,
  MAX_EPISODE_RUNTIME,
  type Season,
  type TvSeries,
  type WatchProvider,
} from '@tvseri.es/schemas';

import {
  providersForWrite,
  showsForWrite,
  UnknownSeriesError,
} from '@/lib/catalogue';
import type { StoredEpisode, StoredSeries } from '@/lib/db/watched';
import { TMDB_CONCURRENCY } from '@/lib/upstream/budget';
import { createLimiter } from '@/utils/limit';
import { seasonNumbersOf, seasonsForMark } from './catalog';

/** A watched episode as a caller names it: the show by id, the episode by number */
type Named = Readonly<{
  episode: Pick<
    EpisodeForWatched,
    'episodeNumber' | 'runtime' | 'seasonNumber'
  >;
  tvSeries: Readonly<{ id: number }>;
  /** The service by id (absent or null: none) */
  watchProvider?: Readonly<{ id: number }> | null;
}>;

type Catalogued<M extends Named> = Omit<
  M,
  'episode' | 'tvSeries' | 'watchProvider'
> &
  Readonly<{
    episode: StoredEpisode;
    tvSeries: StoredSeries;
    watchProvider?: WatchProvider | null;
  }>;

/** What a row copies from TMDB's show */
const storedSeries = (show: TvSeries): StoredSeries => ({
  id: show.id,
  posterPath: show.posterPath,
  slug: show.slug,
  title: show.title,
});

const clampRuntime = (minutes: number) =>
  Math.min(Math.max(minutes, 0), MAX_EPISODE_RUNTIME);

/**
 * An episode as a row stores it: TMDB's when its season lists it; otherwise
 * (Undo putting back an episode TMDB dropped, or a mark the stored copy
 * doesn't list yet) no text at all, only the runtime the caller kept.
 */
const storedEpisode = (
  { episodeNumber, runtime, seasonNumber }: Named['episode'],
  season: Season | undefined,
): StoredEpisode => {
  const listed = season?.episodes.find(
    (episode) => episode.episodeNumber === episodeNumber,
  );
  return listed
    ? {
        airDate: listed.airDate,
        episodeNumber,
        runtime: clampRuntime(listed.runtime),
        seasonNumber,
        stillPath: listed.stillPath || null,
        title: listed.title,
      }
    : {
        airDate: '',
        episodeNumber,
        runtime: clampRuntime(runtime),
        seasonNumber,
        stillPath: null,
        title: '',
      };
};

/**
 * The marks with the show, episode and streaming service as TMDB has them,
 * whatever the caller sent: what a row shows is read on public profiles. One
 * read of the stored copy per show and per season it touches
 * (lib/marking/catalog.ts), the show's own seasons only, and TMDB's service
 * list once (`providersForWrite`). Throws UnknownSeriesError for a show TMDB
 * doesn't know, and UnknownWatchProviderError for a service it doesn't list
 * unless `unknownProvider` is `'drop'` (then stored without one), before
 * anything is written.
 */
export const catalogued = async <M extends Named>(
  marks: ReadonlyArray<M>,
  {
    unknownProvider = 'refuse',
  }: Readonly<{ unknownProvider?: 'drop' | 'refuse' }> = {},
): Promise<Catalogued<M>[]> => {
  const [shows, providers] = await Promise.all([
    showsForWrite(marks.map((mark) => mark.tvSeries.id)),
    providersForWrite(
      marks.flatMap(({ watchProvider }) =>
        watchProvider ? [watchProvider.id] : [],
      ),
      { unknown: unknownProvider },
    ),
  ]);
  const limit = createLimiter(TMDB_CONCURRENCY);
  const seasons = new Map(
    await Promise.all(
      [...shows].map(([id, show]) =>
        limit(async () => {
          const own = seasonNumbersOf(show);
          const touched = marks.flatMap(({ episode, tvSeries }) =>
            tvSeries.id === id && own.has(episode.seasonNumber)
              ? [episode.seasonNumber]
              : [],
          );
          return [id, await seasonsForMark(id, touched)] as const;
        }),
      ),
    ),
  );
  return marks.map(({ episode, tvSeries, watchProvider, ...rest }) => {
    const show = shows.get(tvSeries.id);
    if (!show) {
      throw new UnknownSeriesError(`Unknown series: ${tvSeries.id}`);
    }
    return {
      ...rest,
      ...(watchProvider !== undefined && {
        watchProvider: watchProvider
          ? (providers.get(watchProvider.id) ?? null)
          : null,
      }),
      episode: storedEpisode(
        episode,
        seasons.get(tvSeries.id)?.get(episode.seasonNumber),
      ),
      tvSeries: storedSeries(show),
    };
  });
};
