import { createHash } from 'node:crypto';

import type { TvSeries } from '@tvseri.es/schemas';

import { readThrough } from '@/lib/db/cache/readThrough';
import { searchTvSeries } from '@/lib/tmdb/discover';

/**
 * TMDB's answer to a show title the syncs search for (the matcher's,
 * normalised), shared by every member's runs for a day: a nightly sync of
 * many members asks about the same few shows. An empty answer isn't kept,
 * as TMDB may know the title tomorrow, and a failure isn't either.
 */

const FRESH_SECONDS = 86_400;

/** Hashed: a title may be as long as a service sends it */
const keyOf = (title: string) =>
  `sync-search:v1:${createHash('sha256').update(title).digest('base64url')}`;

export const searchForSync = (
  title: string,
): Promise<ReadonlyArray<TvSeries>> =>
  readThrough(
    keyOf(title),
    (found) => (found.length > 0 ? FRESH_SECONDS : false),
    () => searchTvSeries(title),
  );
