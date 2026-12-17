import 'server-only';

import { createEpisodeMatcher, importItemOf } from '@tvseri.es/import';
import {
  type ConnectionService,
  type ConnectionUnresolved,
  type ConnectionUnresolvedPage,
  ConnectionUnresolvedPageSchema,
  type ImportBatch,
  type ReviewEntry,
  type ReviewPick,
  UNRESOLVED_KEYS_PER_CALL,
  type UnresolvedGroup,
} from '@tvseri.es/schemas';
import { chunk, createLimiter } from '@tvseri.es/utils';

import type { ViewerContext } from '@/auth/viewerContext';
import { apiFetch } from '@/lib/api/client';
import { searchSeries } from '@/lib/import/loaders';
import { loadSeasonForWrite, loadSeriesForWrite } from '@/lib/series/forWrite';
import { revalidateViewerStats } from '@/lib/stats/revalidateViewerStats';

/**
 * A service's review list, for whoever carries the session: the web's
 * actions (the cookie) and the native app's routes (the Bearer token). A
 * fix is matched again here exactly as the import matches, so a doubtful
 * pick is never written; Skip closes entries for good. Each acts on the
 * viewer's own list only. A call that fails before anything closed throws
 * (the action words it, the app's door answers it); one that fails
 * part-way answers what closed and the error it stopped at.
 */

type Token = Pick<ViewerContext, 'accessToken'>;

/** The catalogue reads one fix may run at once (a series pick covers many) */
const CATALOG_CONCURRENCY = 4;
const UNRESOLVED = '/me/connections/:service/unresolved';

/** A write's answer: the keys it closed, and the error it stopped at */
type Closed = Readonly<{ closed: ReadonlyArray<string>; failed: unknown }>;

export type ResolveResult = Closed &
  Readonly<{
    /** Entries the pick didn't settle, with the matcher's new question */
    open: ReadonlyArray<ConnectionUnresolved>;
    written: number;
  }>;

/** The list's page after `cursor` (the API's last key); null: the first */
export const unresolvedPage = (
  { accessToken }: Token,
  service: ConnectionService,
  cursor: string | null,
): Promise<ConnectionUnresolvedPage> =>
  apiFetch(UNRESOLVED, {
    accessToken,
    params: { service },
    query: cursor === null ? undefined : { cursor },
    schema: ConnectionUnresolvedPageSchema,
  });

/**
 * Posts `entries` in the API's chunks of 100 keys, in order; a failure
 * stops there, and the keys the earlier chunks closed stay closed. Throws
 * when the first chunk fails.
 */
async function postInChunks<T>(
  entries: ReadonlyArray<T>,
  keyOf: (entry: T) => string,
  post: (chunk: ReadonlyArray<T>) => Promise<number>,
): Promise<Closed & Readonly<{ written: number }>> {
  const closed: Array<string> = [];
  let written = 0;
  for (const part of chunk(entries, UNRESOLVED_KEYS_PER_CALL)) {
    try {
      written += await post(part);
    } catch (error) {
      if (closed.length === 0) {
        throw error;
      }
      return { closed, failed: error, written };
    }
    closed.push(...part.map(keyOf));
  }
  return { closed, failed: null, written };
}

type Settled = Readonly<
  | { key: string; item: ImportBatch[number] }
  | { key: string; open: ConnectionUnresolved }
>;

/** One entry against the pick: a write, or the matcher's next question */
async function settle(
  match: ReturnType<typeof createEpisodeMatcher>['match'],
  entry: ReviewEntry,
  pick: ReviewPick,
  now: number,
): Promise<Settled> {
  const result = await match({
    ...entry.row,
    ...(pick.kind === 'episode'
      ? { episodeNumber: pick.episodeNumber, seasonNumber: pick.seasonNumber }
      : {}),
    seriesId: pick.seriesId,
  });
  if (result.kind === 'matched') {
    // The API marks it as watched on the service
    return { item: importItemOf(result, entry.watchedAt, now), key: entry.key };
  }
  const { problem } = result;
  const open: ConnectionUnresolved = {
    ...entry,
    kind: problem.kind,
    ...(problem.kind === 'ambiguous'
      ? { candidates: [...problem.candidates] }
      : {}),
    ...(problem.kind === 'episode-not-found'
      ? { episodes: [...problem.episodes], series: problem.series }
      : {}),
  };
  return { key: entry.key, open };
}

/**
 * A pick for one review item's entries (a series for all of them, or an
 * episode for one): what matched is written and leaves the list; what
 * didn't comes back open with the matcher's question (a series without that
 * episode asks which episode it was). The viewer's stats follow a write.
 */
export async function resolveFor(
  viewer: Pick<ViewerContext, 'accessToken' | 'id'>,
  service: ConnectionService,
  {
    entries,
    pick,
  }: Readonly<{ entries: ReadonlyArray<ReviewEntry>; pick: ReviewPick }>,
): Promise<ResolveResult> {
  const limit = createLimiter(CATALOG_CONCURRENCY);
  const { match } = createEpisodeMatcher({
    getSeason: (id, season) => limit(() => loadSeasonForWrite(id, season)),
    getTvSeries: (id) => limit(() => loadSeriesForWrite(id)),
    searchTvSeries: (title) => limit(() => searchSeries(title)),
  });
  const now = Date.now();
  const settled = await Promise.all(
    entries.map((entry) => settle(match, entry, pick, now)),
  );
  const toWrite = settled.flatMap((one) => ('item' in one ? [one] : []));
  const { closed, failed, written } = await postInChunks(
    toWrite,
    ({ key }) => key,
    async (part) => {
      const reply = await apiFetch<Readonly<{ written: number }>>(
        `${UNRESOLVED}/resolve`,
        {
          accessToken: viewer.accessToken,
          body: {
            items: part.map(({ item }) => item),
            keys: part.map(({ key }) => key),
          },
          method: 'POST',
          params: { service },
        },
      );
      return reply.written;
    },
  );
  if (written > 0) {
    revalidateViewerStats(viewer.id);
  }
  return {
    closed,
    failed,
    open: settled.flatMap((one) => ('open' in one ? [one.open] : [])),
    written,
  };
}

/** Skip: the entries leave the list, and later syncs never bring them back */
export async function dismissFor(
  { accessToken }: Token,
  service: ConnectionService,
  keys: ReadonlyArray<string>,
): Promise<Closed> {
  const { closed, failed } = await postInChunks(
    keys,
    (key) => key,
    async (part) => {
      await apiFetch(`${UNRESOLVED}/dismiss`, {
        accessToken,
        body: { keys: part },
        method: 'POST',
        params: { service },
      });
      return 0;
    },
  );
  return { closed, failed };
}

/**
 * Skip all for one group: its open entries closed for good, the ones not
 * loaded yet too. Answers how many closed.
 */
export async function skipAllFor(
  { accessToken }: Token,
  service: ConnectionService,
  group: UnresolvedGroup,
): Promise<number> {
  const { closed } = await apiFetch<Readonly<{ closed: number }>>(
    `${UNRESOLVED}/dismiss-all`,
    {
      accessToken,
      method: 'POST',
      params: { service },
      query: { group },
    },
  );
  return closed;
}
