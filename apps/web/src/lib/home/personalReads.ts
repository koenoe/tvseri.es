import 'server-only';

import type {
  BecauseYouWatched,
  BingeWalls,
  MoreGenre,
} from '@tvseri.es/schemas';

import { apiFetch } from '@/lib/api/client';

/** The series Continue watching draws */
export const CONTINUE_LIMIT = 8;

/** Because you watched X: the API's picks, planned on the page in `rows.ts` */
export const readBecauseYouWatched = (accessToken: string, day: string) =>
  apiFetch<BecauseYouWatched>('/me/home/because-you-watched', {
    accessToken,
    query: { date: day },
  });

/** What to binge's own part: their seasons and watchlist, by the wall each fits */
export const readBingeWalls = async (accessToken: string, day: string) =>
  (
    await apiFetch<BingeWalls>('/me/home/binge-wall', {
      accessToken,
      query: { date: day },
    })
  ).walls;

export const readMoreGenre = (accessToken: string) =>
  apiFetch<MoreGenre>('/me/home/more-genre', { accessToken });
