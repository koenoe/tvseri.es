import 'server-only';

import type { TvSeries } from '@tvseri.es/schemas';
import { cacheTag } from 'next/cache';

import { apiFetch } from '@/lib/api/client';
import { tags } from '@/lib/cache/tags';
import {
  cacheLifeFor,
  tryApi,
  type Unavailable,
} from '@/lib/cache/unavailable';

/**
 * All-time favourites (`GET /collection/top-rated`), uncached. An outage is
 * `Unavailable`.
 */
const readTopRatedShows = (): Promise<ReadonlyArray<TvSeries> | Unavailable> =>
  tryApi(() => apiFetch<ReadonlyArray<TvSeries>>('/collection/top-rated'));

/**
 * All-time favourites, cached for Get started's "Already seen" grid and
 * day-zero Library ("Seen any of these?"): 24 well-known shows on `short`
 * (matching the API's 12 h list refresh), tagged `home`; an outage is kept
 * only for the outage life (`unavailable`).
 */
export async function loadTopRatedShows(): Promise<
  ReadonlyArray<TvSeries> | Unavailable
> {
  'use cache';
  cacheTag(tags.home);
  const shows = await readTopRatedShows();
  cacheLifeFor('short', shows);
  return shows;
}
