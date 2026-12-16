import { PLEX_WATCH_PROVIDER } from '@tvseri.es/constants';
import type { TvSeries, WatchProvider } from '@tvseri.es/schemas';
import { CONNECTION_PROVIDERS } from '@tvseri.es/utils';

import { readThroughStale } from '@/lib/db/cache/readThroughStale';
import { tmdbFetch } from '@/lib/tmdb/client';
import { TMDB_CONCURRENCY } from '@/lib/upstream/budget';
import { UpstreamUnavailableError } from '@/lib/upstream/errors';
import { toWatchProvider } from '@/lib/watchProviders';
import { createLimiter } from '@/utils/limit';
import { MARK_COPY, readShow } from './stored';

/** A write names a show TMDB doesn't know: nothing of it is stored */
export class UnknownSeriesError extends Error {
  override name = 'UnknownSeriesError';
}

/** One show as `showsForWrite` reads it; throws UnknownSeriesError */
export const showForWrite = async (id: number): Promise<TvSeries> => {
  const show = await readShow(id, 'mark');
  if (!show) {
    throw new UnknownSeriesError(`Unknown series: ${id}`);
  }
  return show;
};

/**
 * The shows a write stores rows of, by id: what they're called, their slug,
 * poster and status are TMDB's, never a client's (lists and History are read
 * on public profiles). One read of the mark copy per distinct id
 * (`readShow`: stored an hour, a show TMDB doesn't know too). Throws
 * UnknownSeriesError naming the ids TMDB doesn't know, before anything is
 * written.
 */
export const showsForWrite = async (
  ids: ReadonlyArray<number>,
): Promise<ReadonlyMap<number, TvSeries>> => {
  const distinct = [...new Set(ids)];
  const limit = createLimiter(TMDB_CONCURRENCY);
  const shows = await Promise.all(
    distinct.map((id) => limit(() => readShow(id, 'mark'))),
  );
  const known = new Map(
    distinct.flatMap((id, index) => {
      const show = shows[index];
      return show ? [[id, show] as const] : [];
    }),
  );
  const unknown = distinct.filter((id) => !known.has(id));
  if (unknown.length > 0) {
    throw new UnknownSeriesError(`Unknown series: ${unknown.join(', ')}`);
  }
  return known;
};

/** A write names a streaming service TMDB doesn't list: nothing is stored */
export class UnknownWatchProviderError extends Error {
  override name = 'UnknownWatchProviderError';
}

/**
 * The services the API names itself, without asking TMDB: Plex (id 0, not
 * TMDB's) and the services a sync writes, as TMDB lists them
 */
const OWN_PROVIDERS: ReadonlyMap<number, WatchProvider> = new Map(
  [PLEX_WATCH_PROVIDER, ...Object.values(CONNECTION_PROVIDERS)].map(
    (provider) => [provider.id, toWatchProvider(provider)] as const,
  ),
);

/**
 * Every TV streaming service TMDB knows, in every region (no
 * `watch_region`: that only filters it), by id. Stored a day and kept a
 * month; with a copy older than a day TMDB gets a mark's wait to refresh it
 * before the copy is used, so a write works from the stored list while TMDB
 * can't be asked.
 */
const readProviderCatalogue = async (): Promise<
  ReadonlyMap<number, WatchProvider>
> => {
  const entries = await readThroughStale(
    'tmdb-provider-catalogue:v1',
    24 * 60 * 60,
    MARK_COPY.keepSeconds,
    async () => {
      const response = await tmdbFetch('/3/watch/providers/tv');
      const results = response?.results ?? [];
      if (results.length === 0) {
        // Never stored: an empty list would refuse every service for a day
        throw new UpstreamUnavailableError(
          'tmdb',
          60,
          'no watch providers listed',
        );
      }
      return results.map(({ logo_path, provider_id, provider_name }) => ({
        id: provider_id,
        logoPath: logo_path ?? '',
        name: provider_name,
      }));
    },
    { waitMs: MARK_COPY.waitMs },
  );
  return new Map(
    entries.map((entry) => [entry.id, toWatchProvider(entry)] as const),
  );
};

/**
 * The streaming services a write stores, by id: their names and logos are
 * TMDB's (or the API's own, `OWN_PROVIDERS`), never a client's: History and
 * a member's services are read on public profiles. TMDB's list is read only
 * for an id the API doesn't name itself (`readProviderCatalogue`, stored a
 * day). Throws UnknownWatchProviderError naming the ids TMDB doesn't list,
 * unless `unknown` is `'drop'`, which leaves them out of the answer.
 */
export const providersForWrite = async (
  ids: ReadonlyArray<number>,
  { unknown = 'refuse' }: Readonly<{ unknown?: 'drop' | 'refuse' }> = {},
): Promise<ReadonlyMap<number, WatchProvider>> => {
  const distinct = [...new Set(ids)];
  const rest = distinct.filter((id) => !OWN_PROVIDERS.has(id));
  const catalogue = rest.length > 0 ? await readProviderCatalogue() : null;
  const known = new Map(
    distinct.flatMap((id) => {
      const provider = OWN_PROVIDERS.get(id) ?? catalogue?.get(id);
      return provider ? [[id, provider] as const] : [];
    }),
  );
  const missing = distinct.filter((id) => !known.has(id));
  if (missing.length > 0 && unknown === 'refuse') {
    throw new UnknownWatchProviderError(
      `Unknown watch provider: ${missing.join(', ')}`,
    );
  }
  return known;
};

/** One service as `providersForWrite` reads it */
export const providerForWrite = async (id: number): Promise<WatchProvider> => {
  const provider = (await providersForWrite([id])).get(id);
  if (!provider) {
    throw new UnknownWatchProviderError(`Unknown watch provider: ${id}`);
  }
  return provider;
};
