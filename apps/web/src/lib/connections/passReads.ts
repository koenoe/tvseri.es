import 'server-only';

import {
  type AppConnectionCard,
  type ConnectionService,
  type ConnectionStatus,
  type ConnectionStatusLatest,
  episodeCode,
  type RecentScrobble,
} from '@tvseri.es/schemas';

import { loadConnectionStatusOrNull } from '@/lib/connections/loadStatuses';
import {
  NO_EPISODES,
  scrobbleMarks,
  WEEK_LABEL,
  weekLabel,
} from '@/lib/connections/scrobbleWeek';
import { connectedService } from '@/lib/connections/services';
import { loadSeriesOrNull } from '@/lib/series/loaders';
import { type BroughtInTile, loadSeriesTiles } from '@/lib/welcome/broughtIn';

/**
 * What a pass shows past its link's summary, from its own status (or
 * Plex's): its last watched, with the series' poster, its week, and the
 * series its syncs brought in. Read only for what is linked; posters come
 * from TMDB's cache, and one that misses is a pass without art.
 */
export type PassReads = Readonly<{
  /** The newest mark; null with none */
  lastWatched: AppConnectionCard['lastWatched'];
  /** The series brought in, newest first */
  posters: ReadonlyArray<BroughtInTile>;
  week: AppConnectionCard['week'];
}>;

type Marks = Readonly<{
  /** Newest first: the latest marks */
  recent: ReadonlyArray<RecentScrobble>;
  /** Every mark of the last eight days, newest first */
  week: ReadonlyArray<RecentScrobble>;
}>;

/** "Today, 11:00", as the live list words its marks */
const dayFirst = (at: number) =>
  ({ at, prefix: '', style: 'day-first' }) as const;

async function lastWatchedOf(
  heading: string,
  newestBySync: RecentScrobble | undefined,
  /** Before any sync wrote a mark: the newest entry the link read */
  latest: ConnectionStatusLatest | null,
): Promise<AppConnectionCard['lastWatched']> {
  // The member's own mark names the series; the service says when
  const newest =
    newestBySync ??
    (latest?.mark && { ...latest.mark, watchedAt: latest.watchedAt });
  if (newest) {
    const series = await loadSeriesOrNull(newest.seriesId);
    return {
      at: dayFirst(newest.watchedAt),
      backdrop: series?.backdropImage || null,
      code: episodeCode(newest),
      episode: newest.episodeNumber,
      episodeTitle: newest.episodeTitle ?? null,
      heading,
      logo: series?.titleTreatmentImage || null,
      poster: series?.posterImage || null,
      season: newest.seasonNumber,
      seriesId: newest.seriesId,
      title: series?.title ?? newest.title,
    };
  }
  return latest
    ? {
        at: dayFirst(latest.watchedAt),
        backdrop: null,
        code: null,
        episode: null,
        episodeTitle: latest.episodeTitle,
        heading,
        logo: null,
        poster: null,
        season: null,
        seriesId: null,
        title: latest.title,
      }
    : null;
}

/** A pass's reads from its marks: `latest` only where the link read one (not Plex) */
export async function loadPassReads(
  name: string,
  heading: string,
  marks: Marks,
  latest: ConnectionStatusLatest | null = null,
): Promise<PassReads> {
  const [lastWatched, posters] = await Promise.all([
    lastWatchedOf(heading, marks.recent[0], latest),
    loadSeriesTiles(marks.recent),
  ]);
  const weekMarks = scrobbleMarks(marks.recent, marks.week).map(
    ({ watchedAt }) => watchedAt,
  );
  const isEmpty = lastWatched === null && weekMarks.length === 0;
  return {
    lastWatched,
    posters,
    week: {
      label: isEmpty ? NO_EPISODES : WEEK_LABEL,
      marks: weekMarks,
      title: weekLabel(name),
    },
  };
}

/**
 * The linked services' statuses, read one per linked pass beside the page's
 * one list (a pass shows what the list doesn't carry), and each pass's
 * reads from it. A status that didn't answer is a pass without them.
 */
/** A linked service's pass reads, from its status */
export function loadServiceReads(
  service: ConnectionService,
  status: ConnectionStatus,
): Promise<PassReads> {
  const { copy, name } = connectedService(service);
  return loadPassReads(name, copy.activityHeading, status, status.latest);
}

export async function loadLinkedReads(
  accessToken: string,
  linked: ReadonlyArray<ConnectionService>,
): Promise<
  Readonly<{
    passes: Readonly<Partial<Record<ConnectionService, PassReads | null>>>;
    statuses: ReadonlyArray<ConnectionStatus | null>;
  }>
> {
  const statuses = await Promise.all(
    linked.map((service) => loadConnectionStatusOrNull(accessToken, service)),
  );
  const reads = await Promise.all(
    linked.map((service, index) => {
      const status = statuses[index];
      if (!status?.connected) {
        return null;
      }
      return loadServiceReads(service, status);
    }),
  );
  return {
    passes: Object.fromEntries(
      linked.map((service, index) => [service, reads[index] ?? null]),
    ),
    statuses,
  };
}
