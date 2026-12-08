import 'server-only';

import { HOME_MOMENTS_VERSION } from '@tvseri.es/constants';
import type {
  ConnectedFrom,
  ConnectedPath,
  LibraryIds,
} from '@tvseri.es/schemas';
import { cacheTag } from 'next/cache';

import { apiFetch } from '@/lib/api/client';
import { tags } from '@/lib/cache/tags';
import {
  cacheLifeFor,
  isStandIn,
  isUnavailable,
  tryApi,
  type Unavailable,
} from '@/lib/cache/unavailable';

import { apiDate } from '@/lib/home/day';
import { viewerStart } from '@/lib/home/viewerPaths';

/**
 * The paths from one start show on `day` (`GET /home/connected`): the same
 * for everyone whose start it is, so a shared cached read keyed by the
 * show and the day (CDN and `use cache`, the `medium` life); `null` when
 * there is no path from it (the API's cached 404). Asked with the moments'
 * version, as the toy, so a change in the build misses every older copy.
 */
async function connectedFrom(
  from: number,
  day: string,
  version: number,
): Promise<ConnectedFrom | null | Unavailable> {
  'use cache';
  cacheTag(tags.home);
  const date = apiDate(day);
  const result = await tryApi(() =>
    apiFetch<ConnectedFrom>('/home/connected', {
      notFound: 'null',
      query: { date, from, v: version },
    }),
  );
  const standIn = !isUnavailable(result) && !!result && isStandIn(result, date);
  cacheLifeFor(standIn ? 'unavailable' : 'medium', result);
  return result;
}

/**
 * Connected by from a signed-in viewer's own start: one of their finished
 * shows (else a favourite, else a show in progress, `viewerStart`), every
 * path from it (a shared read keyed by the show and the day). None when
 * they have no start, when it is the day's own start (the toy already holds
 * those paths) or when the read fails: the page then plans the day's paths
 * (`rows.ts`, which also leaves out a path whose end is in their lists).
 */
export async function getOwnPaths(
  ids: LibraryIds,
  day: string,
  sharedStart: number | undefined,
): Promise<ReadonlyArray<ConnectedPath>> {
  const own = viewerStart(ids, day);
  if (own === undefined || own === sharedStart) {
    return [];
  }
  const answer = await connectedFrom(own, day, HOME_MOMENTS_VERSION);
  return isUnavailable(answer) || !answer ? [] : answer.paths;
}
