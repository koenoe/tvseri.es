import 'server-only';

import type { TvSeries } from '@tvseri.es/schemas';
import { cacheTag } from 'next/cache';

import { apiFetch } from '@/lib/api/client';
import { tags } from '@/lib/cache/tags';
import {
  cacheLifeFor,
  isUnavailable,
  tryApi,
  type Unavailable,
} from '@/lib/cache/unavailable';

/**
 * All-time favourites (`GET /collection/top-rated`), cached for the
 * welcome's top-rated list and day-zero Library ("Seen any of these?"): 24
 * well-known shows on `short` (matching the API's 12 h list refresh), tagged
 * `home`; an outage is `Unavailable`, kept only for the outage life
 * (`unavailable`).
 */
export async function loadTopRatedShows(): Promise<
  ReadonlyArray<TvSeries> | Unavailable
> {
  'use cache';
  cacheTag(tags.home);
  const shows = await tryApi(() =>
    apiFetch<ReadonlyArray<TvSeries>>('/collection/top-rated'),
  );
  cacheLifeFor('short', shows);
  return shows;
}

/**
 * The same for "Seen any of these?", which stays away until the API answers:
 * an outage is null; any other error is a bug and throws
 */
export async function loadTopRatedOrNull(): Promise<ReadonlyArray<TvSeries> | null> {
  const shows = await loadTopRatedShows();
  return isUnavailable(shows) ? null : shows;
}
