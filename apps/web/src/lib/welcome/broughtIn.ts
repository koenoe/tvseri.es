import 'server-only';

import type { ConnectionStatus, RecentScrobble } from '@tvseri.es/schemas';

import { loadSeriesOrNull } from '@/lib/series/loaders';

const MAX_BROUGHT_IN = 12;

/** One poster in the welcome's "Brought in · n" rail */
export type BroughtInTile = Readonly<{
  poster: string | null;
  seriesId: number;
  title: string;
}>;

/** Deduplicates synced `recent` episodes into newest-first unique series */
function recentSeriesFrom(
  recent: ReadonlyArray<RecentScrobble>,
): ReadonlyArray<Readonly<{ seriesId: number; title: string }>> {
  const entries = [...recent].sort((a, b) => b.watchedAt - a.watchedAt);
  const seen = new Set<number>();
  const unique: Array<Readonly<{ seriesId: number; title: string }>> = [];
  for (const entry of entries) {
    if (seen.has(entry.seriesId)) {
      continue;
    }
    seen.add(entry.seriesId);
    unique.push({ seriesId: entry.seriesId, title: entry.title });
    if (unique.length >= MAX_BROUGHT_IN) {
      break;
    }
  }
  return unique;
}

/**
 * The series in these marks, newest first, up to 12, with their posters: a
 * pass's arrivals, and the welcome's across its services
 */
export async function loadSeriesTiles(
  recent: ReadonlyArray<RecentScrobble>,
): Promise<ReadonlyArray<BroughtInTile>> {
  return Promise.all(
    recentSeriesFrom(recent).map(async ({ seriesId, title }) => {
      const series = await loadSeriesOrNull(seriesId);
      return {
        poster: series?.posterImage ?? null,
        seriesId,
        title: series?.title ?? title,
      };
    }),
  );
}

/**
 * The series a member's services brought in, newest first, up to 12, with
 * their posters: the welcome's connect step, on the web and in the app
 */
export const loadBroughtIn = (
  statuses: ReadonlyArray<ConnectionStatus | null>,
): Promise<ReadonlyArray<BroughtInTile>> =>
  loadSeriesTiles(
    statuses.flatMap((status) => (status?.connected ? status.recent : [])),
  );
