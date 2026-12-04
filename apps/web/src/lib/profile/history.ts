import 'server-only';

import type {
  LastImport,
  StatsYears,
  WatchSource,
  WatchSourceCounts,
} from '@tvseri.es/schemas';
import { dayKeyIn, pluralNoun } from '@tvseri.es/utils';
import { cache } from 'react';

import { apiFetch } from '@/lib/api/client';
import {
  isUnavailable,
  tryApi,
  type Unavailable,
} from '@/lib/cache/unavailable';
import { type HistoryDiaryPage, loadHistoryPage } from '@/lib/profile/pages';
import { openImportOf } from '@/lib/profile/views';
import { getDaily } from '@/lib/stats/loaders';
import { getStatsTimeZone } from '@/lib/stats/timeZone';
import { type CameFrom, cameFrom } from './cameFrom';

import {
  jumpRange,
  type MonthKey,
  monthIndex,
  monthRange,
  newerMonth,
  thisWeek,
  thisWeekFromPage,
  weekYears,
} from './diary';

/**
 * History's reads besides the diary's pages: the month index and month
 * lines (`/stats/years`, per request), This week (`/stats/:year/daily`,
 * cached), both public (never the viewer's token), and "Newer" (one whole
 * month above a jump).
 */

/**
 * `/stats/years` (months, undated), or `Unavailable`. Read per request like
 * the diary (the API computes it per request and never lets the CDN keep
 * it), not through the Stats page's 5-minute copy: the header total and the
 * month lines agree with the diary right after a mark. Deduped per render
 * across History's holes (`apiFetch`).
 */
export function loadHistoryYears(
  userId: string,
): Promise<StatsYears | Unavailable> {
  return tryApi(() =>
    apiFetch<StatsYears>('/user/:id/stats/years', { params: { id: userId } }),
  );
}

/**
 * Came from's counts (`GET /user/:id/watched/sources`, members see them on
 * anyone's History), `Unavailable`, or null from an API from before
 * History sources (a 404): Came from then stays away, and with it
 * `?from=`. Per
 * request, deduped across History's holes (`apiFetch`).
 */
function loadSourceCounts(
  read: Readonly<{ accessToken: string; userId: string }>,
): Promise<WatchSourceCounts | null | Unavailable> {
  return tryApi(() =>
    apiFetch<WatchSourceCounts>('/user/:id/watched/sources', {
      accessToken: read.accessToken,
      notFound: 'null',
      params: { id: read.userId },
    }),
  );
}

/**
 * Came from's list and the source the page shows (`?from=`, only while the
 * counts are known: without them there's no list to clear it from)
 */
export async function loadCameFrom(
  read: Readonly<{ accessToken: string; userId: string }>,
  asked: WatchSource | null,
): Promise<
  Readonly<{
    from: WatchSource | null;
    list: CameFrom | null;
    /** The asked source's episodes: `1,200` and `episodes` (a phone hides the noun) */
    total: Readonly<{ count: number; noun: string }> | null;
  }>
> {
  const counts = await loadSourceCounts(read);
  if (!counts || isUnavailable(counts)) {
    return { from: null, list: null, total: null };
  }
  const count = asked ? (counts.sources[asked] ?? 0) : null;
  return {
    from: asked,
    list: cameFrom(counts),
    total:
      count === null ? null : { count, noun: pluralNoun(count, 'episode') },
  };
}

/** "This week · 1 episode · Wed 11" from the daily counts (two years across New Year), the owner's local week (`timeZone`) */
export async function loadThisWeek(
  userId: string,
  now: number,
  timeZone: string,
): Promise<ReturnType<typeof thisWeek> | Unavailable> {
  const dailies = await Promise.all(
    weekYears(now, timeZone).map((year) => getDaily(userId, year)),
  );
  const days = [];
  for (const daily of dailies) {
    if (isUnavailable(daily)) {
      return daily;
    }
    days.push(...daily.days);
  }
  return thisWeek(days, now, timeZone);
}

/**
 * The zone the diary's days and months are in: the owner's, the one their
 * stats count in (`getStatsTimeZone`, cached, one GetItem, so nothing waits
 * on `/stats/years`); UTC while it can't be read
 */
export async function loadHistoryTimeZone(userId: string): Promise<string> {
  const timeZone = await getStatsTimeZone(userId);
  return isUnavailable(timeZone) ? 'UTC' : timeZone;
}

/**
 * The owner's last import while it can be undone (their CSV tags link
 * there), from their account; null for anyone else's History, whose
 * account is never read. The caller says how to read it (the web's session,
 * an app's token), so nothing here reads a cookie.
 */
export async function loadOpenImport(
  owner: boolean,
  account: () => Promise<Readonly<{ lastImport?: LastImport }> | null>,
): Promise<string | null> {
  return owner ? openImportOf((await account())?.lastImport) : null;
}

/**
 * A diary read: the owner's carries their open last import (`openImport`,
 * `openImportOf`), so the page and its sidebar share one newest page
 */
type OwnRead = Readonly<{
  accessToken: string;
  openImport?: string | null;
  userId: string;
}>;

/**
 * The diary's newest page, deduped per request (React `cache`): History's
 * page and its Jump-to sidebar both draw This week from it.
 */
const loadNewestPage = cache(
  (accessToken: string, userId: string, openImport: string | null = null) =>
    loadHistoryPage({ accessToken, limit: 100, openImport, userId }),
);

/**
 * Starts the newest page before the zone is known (it needs none); whoever
 * awaits it later gets the same read. Observed here, so a read nobody ends
 * up awaiting leaves no unhandled rejection.
 */
function startNewestPage(read: OwnRead): void {
  loadNewestPage(read.accessToken, read.userId, read.openImport ?? null).catch(
    () => undefined,
  );
}

/**
 * The owner's This week: from the diary's newest page when it reaches back
 * before Monday (one small read, shared with the diary), else from the
 * year's daily counts.
 */
async function loadHistoryWeek(
  read: OwnRead,
  now: number,
  timeZone: string,
): Promise<ReturnType<typeof thisWeek> | Unavailable> {
  const newest = await loadNewestPage(
    read.accessToken,
    read.userId,
    read.openImport ?? null,
  );
  return (
    thisWeekFromPage(newest.items, newest.nextCursor !== null, now, timeZone) ??
    loadThisWeek(read.userId, now, timeZone)
  );
}

/**
 * History's first render: the years (month index, undated count),
 * the diary's first page and the owner's This week. The years are read in
 * parallel with the diary, not before it (the zone comes from
 * `getStatsTimeZone`). `month`: a jump's month, or null for the newest.
 */
export async function loadHistoryStart(
  read: OwnRead,
  month: MonthKey | null,
  owner: boolean,
  now: number,
  from: WatchSource | null = null,
) {
  const years = loadHistoryYears(read.userId);
  // awaited below; observed now, so a failed zone read leaves no unhandled
  // rejection behind
  years.catch(() => undefined);
  if ((!month && !from) || owner) {
    // the newest page needs no zone (the diary's first page, or This week's
    // source): it starts beside the zone read, and the call below shares it.
    // A filtered first page reads its own, so a visitor's never needs it
    startNewestPage(read);
  }
  const zone = loadHistoryTimeZone(read.userId);
  // only a jump's range needs the zone: a source's first page starts beside
  // its read (observed now, awaited after the zone)
  const firstPage = month
    ? zone.then((timeZone) =>
        loadHistoryPage({
          ...read,
          ...jumpRange(month, timeZone),
          ...(from ? { from } : {}),
          limit: 100,
        }),
      )
    : from
      ? loadHistoryPage({ ...read, from, limit: 100 })
      : loadNewestPage(read.accessToken, read.userId, read.openImport ?? null);
  firstPage.catch(() => undefined);
  const timeZone = await zone;
  const [first, week, yearsAnswer] = await Promise.all([
    firstPage,
    owner ? loadHistoryWeek(read, now, timeZone) : null,
    years,
  ]);
  return { first, timeZone, week, years: yearsAnswer };
}

/**
 * The owner's This week for History's Jump-to sidebar (in their zone), read
 * in parallel with the years it needs anyway (the month index).
 */
export async function loadJumpWeek(read: OwnRead, now: number) {
  startNewestPage(read);
  const timeZone = await loadHistoryTimeZone(read.userId);
  return loadHistoryWeek(read, now, timeZone);
}

/** A month is at most this many reads of 100 (a 300-episode month is three) */
const MONTH_READS = 10;

/** One month's watches, read 100 at a time; `newer` as its first read names it */
async function readMonth(
  read: OwnRead,
  key: MonthKey,
  timeZone: string,
  from: WatchSource | undefined,
) {
  const range = monthRange(key, timeZone);
  const items = [];
  let newer: number | null | undefined;
  let cursor: string | null = null;
  for (let index = 0; index < MONTH_READS; index++) {
    const page: HistoryDiaryPage = await loadHistoryPage({
      ...read,
      ...range,
      cursor,
      ...(from ? { from } : {}),
      limit: 100,
    });
    if (index === 0) {
      newer = page.newer;
    }
    items.push(...page.items);
    cursor = page.nextCursor;
    if (!cursor) {
      break;
    }
  }
  return { items, newer };
}

/**
 * Months a source's "Newer" reads at most: the one the index named, then
 * the one its empty answer points to (which holds a watch)
 */
const NEWER_HOPS = 2;

/**
 * "Newer: April 2024": the whole month, read 100 at a time, with the month
 * above it as `prevCursor` (null at the newest). Under `from` the index's
 * month (it counts every source) can hold none of that source's watches:
 * its empty answer names the nearest newer one, whose month is read
 * instead, so the months above stay reachable. Empty only when the source
 * has nothing newer, and then nothing is above.
 */
export async function loadNewerMonth(
  read: OwnRead,
  key: MonthKey,
  from?: WatchSource,
) {
  const [years, timeZone] = await Promise.all([
    loadHistoryYears(read.userId),
    loadHistoryTimeZone(read.userId),
  ]);
  let month = key;
  let answer = await readMonth(read, month, timeZone, from);
  for (let hop = 1; hop < NEWER_HOPS && from; hop++) {
    const next =
      answer.items.length === 0 && typeof answer.newer === 'number'
        ? dayKeyIn(answer.newer, timeZone).slice(0, 7)
        : null;
    if (!next || next <= month) {
      break;
    }
    month = next;
    answer = await readMonth(read, month, timeZone, from);
  }
  if (from && answer.items.length === 0) {
    return { items: [], nextCursor: null, prevCursor: null };
  }
  const newer = isUnavailable(years)
    ? null
    : newerMonth(month, monthIndex(years.years));
  return {
    items: answer.items,
    nextCursor: null,
    prevCursor: newer?.key ?? null,
  };
}
