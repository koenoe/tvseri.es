import 'server-only';

import {
  type BecauseYouWatched,
  type ComingUpItem,
  type GetStartedStatus,
  GetStartedStatusSchema,
  type MoreGenre,
  type Overview,
  type UpNextItem,
} from '@tvseri.es/schemas';
import {
  getShowSummaries,
  type ShowSummary,
  summaryIds,
} from '@/app/(site)/_discover/data/summaries';
import auth, { type Session } from '@/auth';
import { getViewer } from '@/auth/viewer';
import { loadUpNextArt } from '@/components/up-next/loadUpNextArt';
import type { UpNextArt } from '@/components/up-next/UpNextItemCard';
import { apiFetch } from '@/lib/api/client';
import { isUnavailable } from '@/lib/cache/unavailable';
import { resolveRegion } from '@/lib/geo';
import { isGetStartedDone } from '@/lib/profile/getStartedDone';
import { isNewAccount } from '@/lib/profile/isNewAccount';

import { apiDate } from './day';
import { thisWeekOf } from './thisWeek';

/**
 * The streamed half of the home page: only ever called inside a Suspense
 * hole, after `auth()`. Signed out, every one of these is null and its hole
 * renders nothing (no skeleton). Token routes are private: never in
 * a shared cache.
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

/** Signed in: the session; signed out: null; a session that failed to load throws */
export async function getViewerSession(): Promise<Session | null> {
  const [session, claimed] = await Promise.all([auth(), getViewer()]);
  if (session.user) {
    return session;
  }
  if (claimed) {
    throw new ViewerUnavailableError();
  }
  return null;
}

/**
 * The viewer's access token from the verified cookie alone (no `GET /me`),
 * so a personal read can start before the profile arrives
 */
export async function getViewerToken(): Promise<string | null> {
  return (await getViewer())?.accessToken ?? null;
}

/**
 * A personal read that needs only the token: it starts from the verified
 * cookie at once, beside the profile (`GET /me`), which only decides signed
 * in or failed (`getViewerSession` throws when the profile can't be read, so the
 * row shows its failed state). Signed out: null, and nothing is read.
 */
export async function readAsViewer<T>(
  read: (accessToken: string) => Promise<T>,
): Promise<T | null> {
  const accessToken = await getViewerToken();
  if (!accessToken) {
    return null;
  }
  const [viewer, data] = await Promise.all([
    getViewerSession(),
    read(accessToken),
  ]);
  return viewer ? data : null;
}

export type ContinueWatchingData = Readonly<{
  first: UpNextArt | null;
  /** the second show's, for when the first leaves after a mark */
  second: UpNextArt | null;
  items: ReadonlyArray<UpNextItem>;
  /** Every show in the viewer's Up next, not only the ones drawn */
  count: number;
}>;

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
 * This week for you: the viewer's own airings of the next seven days, from
 * the overview's Coming up (the profile's read, same window rules; the API
 * applies their saved country before the region sent). One read per
 * request (`apiFetch` dedupes it), for the row and for the plan of the rows
 * below that give way to it.
 */
export async function readThisWeek(
  accessToken: string,
): Promise<ReadonlyArray<ComingUpItem>> {
  const overview = await apiFetch<Overview>('/me/overview', {
    accessToken,
    query: { region: await resolveRegion() },
  });
  return thisWeekOf(overview.comingUp);
}

/**
 * Continue watching: the viewer's Up next, then the first two shows'
 * art. Takes the token, not the session, so it starts while `GET /me` is
 * still on its way.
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
 * Get started: only in a user's first 30 days, until it hides itself. A
 * failed read fails the whole slot; the profile's `loadGetStartedStatus`
 * hides only its block. Deliberately separate failure policies.
 */
export async function getGetStarted(
  session: Session,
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

/** More {genre}, as the API picks it */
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
