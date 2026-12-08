import 'server-only';

import {
  type BecauseYouWatched,
  type ComingUpItem,
  type ConnectionSummary,
  ConnectionSummaryListSchema,
  type GetStartedStatus,
  GetStartedStatusSchema,
  type MoreGenre,
  type Overview,
  type User,
} from '@tvseri.es/schemas';
import {
  getShowSummaries,
  type ShowSummary,
  summaryIds,
} from '@/app/(site)/_discover/data/summaries';
import type { ViewerContext } from '@/auth/viewerContext';
import { loadUpNextArt } from '@/components/up-next/loadUpNextArt';
import { apiFetch } from '@/lib/api/client';
import { isUnavailable } from '@/lib/cache/unavailable';
import { apiDate } from '@/lib/home/day';
import type { ContinueWatchingData } from '@/lib/home/order';
import { isGetStartedDone } from '@/lib/profile/getStartedDone';
import { isNewAccount } from '@/lib/profile/isNewAccount';
import { thisWeekOf } from './thisWeek';

/**
 * The streamed half of the home page: only ever called inside a Suspense
 * hole, for the viewer the section passes (`cookieViewer()`). Signed out,
 * every one of these is null and its hole renders nothing (no skeleton).
 * Token routes are private: never in a shared cache.
 */

const CONTINUE_LIMIT = 8;

/**
 * The session cookie holds a verified token but the profile (`GET /me`)
 * could not be read: a failed read, not a signed-out viewer, so the
 * personal row shows its failed state (with Try again) instead of vanishing
 * from the space its placeholder held.
 */
class ViewerUnavailableError extends Error {
  constructor() {
    super('The signed-in viewer could not be read');
    this.name = 'ViewerUnavailableError';
  }
}

export type ViewerSession = Readonly<{ accessToken: string; user: User }>;

/**
 * Signed in: the viewer with their profile; signed out: null; a verified
 * viewer whose profile failed to load throws
 */
export async function viewerSession(
  ctx: ViewerContext | null,
): Promise<ViewerSession | null> {
  if (!ctx) {
    return null;
  }
  const user = await ctx.user();
  if (!user) {
    throw new ViewerUnavailableError();
  }
  return { accessToken: ctx.accessToken, user };
}

/**
 * A personal read that needs only the token: it starts at once, beside the
 * profile (`GET /me`), which only decides signed in or failed
 * (`viewerSession` throws when the profile can't be read, so the row shows
 * its failed state). Signed out: null, and nothing is read.
 */
export async function readAsViewer<T>(
  ctx: ViewerContext | null,
  read: (accessToken: string) => Promise<T>,
): Promise<T | null> {
  if (!ctx) {
    return null;
  }
  const [viewer, data] = await Promise.all([
    viewerSession(ctx),
    read(ctx.accessToken),
  ]);
  return viewer ? data : null;
}

/**
 * The viewer's Up next (`/me/overview?view=up-next`, the API skips the
 * blocks the row doesn't draw): one read per request (`apiFetch` dedupes
 * it), for the row and for the rows below that give way to it
 */
const readUpNext = async (accessToken: string) =>
  (
    await apiFetch<Overview>('/me/overview', {
      accessToken,
      query: { view: 'up-next' },
    })
  ).upNext;

/** The shows Continue watching draws, which no row below it repeats */
export const continueShowIds = async (accessToken: string) =>
  (await readUpNext(accessToken))
    .slice(0, CONTINUE_LIMIT)
    .map((item) => item.seriesId);

/**
 * From the overview's Coming up (the profile's read, same window rules; the API
 * applies their saved country before `region`, where they are, which the caller
 * resolves). One read per request (`apiFetch` dedupes it), for the row and for
 * the plan of the rows below that give way to it.
 */
export async function readThisWeek(
  accessToken: string,
  region: string,
): Promise<ReadonlyArray<ComingUpItem>> {
  const overview = await apiFetch<Overview>('/me/overview', {
    accessToken,
    query: { region },
  });
  return thisWeekOf(overview.comingUp);
}

/**
 * Takes the token, not the session, so it starts while `GET /me` is still on
 * its way.
 */
export async function getContinueWatching(
  accessToken: string,
): Promise<ContinueWatchingData | null> {
  const upNext = await readUpNext(accessToken);
  const items = upNext.slice(0, CONTINUE_LIMIT);
  const [head] = items;
  if (!head) {
    return null;
  }
  // the show page's own loader (cached; with images: the tile draws the
  // logo), for the head and the show that takes its place when it leaves
  const [first, second] = await Promise.all([
    loadUpNextArt(head.seriesId),
    loadUpNextArt(items[1]?.seriesId),
  ]);
  return { count: upNext.length, first, items, second };
}

/**
 * The viewer's connected streaming services (`GET /me/connections`), for
 * Home's Continue watching title row. Returns null on failure so Continue
 * watching never fails on a secondary connections read.
 */
export async function getHomeConnections(
  accessToken: string,
): Promise<ReadonlyArray<ConnectionSummary> | null> {
  try {
    const result = await apiFetch('/me/connections', {
      accessToken,
      schema: ConnectionSummaryListSchema,
    });
    return result.connections;
  } catch {
    return null;
  }
}

/**
 * Get started: only in a user's first 30 days, until it hides itself. A
 * failed read fails the whole slot; the profile's `loadGetStartedStatus`
 * hides only its block. Deliberately separate failure policies.
 */
export async function getGetStarted(
  session: ViewerSession,
): Promise<GetStartedStatus | null> {
  if (!isNewAccount(session.user.createdAt, Date.now())) {
    return null;
  }
  // An answer that isn't a status fails like any failed read (the slot's
  // failed state), never a half-drawn block
  const status = await apiFetch('/me/get-started', {
    accessToken: session.accessToken,
    schema: GetStartedStatusSchema,
  });
  // Done, it is gone: the slot goes back to Continue watching at once
  return isGetStartedDone(status) ? null : status;
}

/** Because you watched X: the API's picks, planned on the page in `rows.ts` */
export const readBecauseYouWatched = (accessToken: string, day: string) =>
  apiFetch<BecauseYouWatched>('/me/home/because-you-watched', {
    accessToken,
    query: { date: apiDate(day) },
  });

/** If you liked X (the signed-in toy on its days), as the API picks it */
export const getIfYouLiked = (accessToken: string, day: string) =>
  apiFetch<BecauseYouWatched>('/me/home/if-you-liked', {
    accessToken,
    query: { date: apiDate(day) },
  });

export const readMoreGenre = (accessToken: string) =>
  apiFetch<MoreGenre>('/me/home/more-genre', { accessToken });

/** More {genre} and each show's numbers for its caption, by id */
export type MoreGenreRead = MoreGenre &
  Readonly<{ summaries: Readonly<Record<number, ShowSummary>> }>;

/**
 * The row's shows with their numbers: a discover result has no episodes
 * or length, so Discover's summaries fill them, cached by the ids alone;
 * unavailable, the tiles show the year
 */
export async function withSummaries(data: MoreGenre): Promise<MoreGenreRead> {
  const summaries = await getShowSummaries(
    summaryIds(data.items.map((show) => show.id)),
  );
  return { ...data, summaries: isUnavailable(summaries) ? {} : summaries };
}
