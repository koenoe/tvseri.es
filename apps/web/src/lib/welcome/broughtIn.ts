import 'server-only';

import type { ConnectionStatus } from '@tvseri.es/schemas';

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
  statuses: ReadonlyArray<ConnectionStatus | null>,
): ReadonlyArray<Readonly<{ seriesId: number; title: string }>> {
  const entries = statuses
    .flatMap((status) => (status?.connected ? status.recent : []))
    .sort((a, b) => b.watchedAt - a.watchedAt);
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
 * The series a member's services brought in, newest first, up to 12, with
 * their posters: the welcome's connect step, on the web and in the app
 */
export async function loadBroughtIn(
  statuses: ReadonlyArray<ConnectionStatus | null>,
): Promise<ReadonlyArray<BroughtInTile>> {
  return Promise.all(
    recentSeriesFrom(statuses).map(async ({ seriesId, title }) => {
      const series = await loadSeriesOrNull(seriesId);
      return {
        poster: series?.posterImage ?? null,
        seriesId,
        title: series?.title ?? title,
      };
    }),
  );
}
