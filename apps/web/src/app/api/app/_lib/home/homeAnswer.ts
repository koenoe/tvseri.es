import 'server-only';

import type { AppHome } from '@tvseri.es/schemas';
import { todayUtc } from '@tvseri.es/utils';
import { CACHE_HEADERS } from '@/app/api/cacheHeaders';
import { ApiError } from '@/lib/api/client';
import { untilUtcMidnightHeader } from '@/lib/cache/untilUtcMidnight';
import { getHomeDay, getSharedRows, isStandInDay } from '@/lib/home/loaders';
import { resolveHome } from '@/lib/home/order';
import type { HomeRows } from '@/lib/home/rows';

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
    bingeWall: Promise.resolve(rows.bingeWall),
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
  const sections = appSections(
    await resolveHome(await sharedPlan(day)),
    day,
    false,
  );
  if (sections.length > 0 && sections.every((section) => section.failed)) {
    throw new ApiError(503, 'Unavailable');
  }
  return { day, sections: [...sections] };
}

/**
 * How long the CDN keeps a signed-out Home: until midnight, as the page's
 * day (`untilUtcMidnightHeader`); only the outage life (`unavailable`, 30
 * s) when a section failed, a list stood in with another day's
 * (`isStandInDay`, as the page's plan) or the answer still names
 * yesterday (the day's entry turns over up to 15 minutes late), so the
 * next visit builds it again
 */
export async function homeLife(
  home: AppHome,
  now = new Date(),
): Promise<string> {
  const settled =
    home.day === todayUtc(now.getTime()) &&
    home.sections.every((section) => !section.failed) &&
    !(await isStandInDay(home.day));
  return settled ? untilUtcMidnightHeader(now) : CACHE_HEADERS.unavailable;
}
