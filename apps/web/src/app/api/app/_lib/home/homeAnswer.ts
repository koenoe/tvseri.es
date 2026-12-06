import 'server-only';

import type { AppHome } from '@tvseri.es/schemas';
import { todayUtc } from '@tvseri.es/utils';

import { getHomeDay, getSharedRows } from '@/app/(site)/_home/data/home';
import { resolveHome } from '@/app/(site)/_home/data/order';
import type { HomeRows } from '@/app/(site)/_home/data/rows';
import { CACHE_HEADERS } from '@/app/api/cacheHeaders';
import { ApiError } from '@/lib/api/client';
import { untilUtcMidnightHeader } from '@/lib/cache/untilUtcMidnight';

import { appSections } from './homeSections';

/**
 * The signed-out page's plan (`getSharedRows`: planned once a day and
 * cached, as the page renders it) as the rows `resolveHome` lists; the
 * viewer's own rows are for a viewer only
 */
const sharedPlan = async (day: string): Promise<HomeRows> => {
  const rows = await getSharedRows(day);
  return {
    becauseYouWatched: Promise.resolve(null),
    feature: Promise.resolve(rows.feature),
    hiddenGems: Promise.resolve(rows.hiddenGems),
    moreGenre: Promise.resolve(null),
    newThisWeek: Promise.resolve(rows.newThisWeek),
    pick: Promise.resolve(rows.pick),
    premieres: Promise.resolve(rows.premieres),
    spotlight: Promise.resolve(rows.spotlight),
    topPicks: Promise.resolve(rows.topPicks),
    toy: Promise.resolve(rows.toy),
  };
};

/**
 * Home for everyone (signed out): today's (`getHomeDay`, UTC) sections in
 * the page's order. A section whose read failed stays, as its failed
 * state; when every one failed, the read failed (502) and the app keeps
 * the Home it has.
 */
export async function sharedHome(): Promise<AppHome> {
  const day = await getHomeDay();
  const sections = appSections(await resolveHome(await sharedPlan(day)), day);
  if (sections.length > 0 && sections.every((section) => section.failed)) {
    throw new ApiError(503, 'Unavailable');
  }
  return { day, sections: [...sections] };
}

/**
 * How long the CDN keeps a signed-out Home: until midnight, as the page's
 * day (`untilUtcMidnightHeader`); only the outage life (`unavailable`, 30
 * s) when a section failed or the answer still names yesterday (the day's
 * entry turns over up to 15 minutes late), so the next visit builds it
 * again
 */
export function homeLife(home: AppHome, now = new Date()): string {
  const settled =
    home.day === todayUtc(now.getTime()) &&
    home.sections.every((section) => !section.failed);
  return settled ? untilUtcMidnightHeader(now) : CACHE_HEADERS.unavailable;
}
