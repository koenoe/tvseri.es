import { WATCH_PROVIDER_PRIORITY } from '@tvseri.es/constants';
import type {
  TmdbTvSeriesWatchProviders,
  WatchProvider,
} from '@tvseri.es/schemas';
import { providerKeyOf } from '@tvseri.es/utils';
import { tmdbFetch } from '@/lib/tmdb/client';
import { readSeriesBundle } from '@/lib/tmdb/seriesBundle';
import { toWatchProvider } from '@/lib/watchProviders';

const fromTmdbProvider = (
  provider: Readonly<{
    logo_path: string;
    provider_id: number;
    provider_name: string;
  }>,
): WatchProvider =>
  toWatchProvider({
    id: provider.provider_id,
    logoPath: provider.logo_path,
    name: provider.provider_name,
  });

/**
 * A show's where-to-watch in a region, from the show's stored bundle
 * (`readSeriesBundle`: every region, the same for every viewer), so the
 * profile's tickets, the single-episode mark and the show page share one
 * TMDB call per show a day. With a stored copy, a read waits on the
 * (low-priority) refresh only for what is left of its refresh wait.
 */
export async function fetchTvSeriesWatchProviders(
  id: number,
  region = 'US',
): Promise<WatchProvider[]> {
  const series = await readSeriesBundle(id, { standIn: true });
  return providersIn(series?.['watch/providers'], region);
}

/** Our order for a provider, else TMDB's */
const priorityOf = (
  provider: Readonly<{
    display_priority?: number;
    provider_id: number;
    provider_name: string;
  }>,
) =>
  WATCH_PROVIDER_PRIORITY[
    providerKeyOf({ id: provider.provider_id, name: provider.provider_name })
  ] ??
  provider.display_priority ??
  0;

/** A region's offers we show, in our order */
function providersIn(
  watchProviders: TmdbTvSeriesWatchProviders | undefined,
  region: string,
): WatchProvider[] {
  const regionProviders = watchProviders?.results?.[region];
  const flatrate = regionProviders?.flatrate ?? [];
  // Free and ad-supported services are shown like subscription ones
  const offersOf = (kind: 'ads' | 'free') => {
    const offers = regionProviders?.[kind];
    return Array.isArray(offers) ? offers : [];
  };
  const providers = [...offersOf('free'), ...offersOf('ads'), ...flatrate];

  return providers
    .sort((a, b) => priorityOf(a) - priorityOf(b))
    .map(fromTmdbProvider);
}

export async function fetchTvSeriesWatchProvider(
  id: number,
  region = 'US',
): Promise<WatchProvider | null> {
  const watchProviders = await fetchTvSeriesWatchProviders(id, region);
  const watchProvider = watchProviders[0] ?? null;

  return watchProvider;
}

export async function fetchWatchProviders(
  region = 'US',
): Promise<WatchProvider[]> {
  const watchProviders = await tmdbFetch('/3/watch/providers/tv', {
    query: { watch_region: region },
  });

  return [...(watchProviders?.results ?? [])]
    .sort((a, b) => {
      const priorityA = a.display_priorities?.[region] ?? a.display_priority;
      const priorityB = b.display_priorities?.[region] ?? b.display_priority;
      return priorityA - priorityB;
    })
    .map(fromTmdbProvider);
}
