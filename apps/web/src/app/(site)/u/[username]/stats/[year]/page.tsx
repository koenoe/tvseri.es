import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { Suspense, ViewTransition } from 'react';
import { isUnavailable } from '@/lib/cache/unavailable';
import statsPath from '@/lib/routing/statsPath';
import { getStatsUser } from '@/lib/stats/loaders';
import { parseStatsYear } from '@/lib/stats/statsYear';
import StatsBody, { StatsBodySkeleton } from './_components/StatsBody';

/**
 * `/u/{username}/stats/{year}`: the one public
 * profile page. Everything on it is about the profile owner, read from
 * cached loaders (the shortest life `statsCurrent`; tags `user:{id}` and
 * `stats:{id}`): no `auth()`, cookies or headers. Only the `+` buttons of
 * Popular unwatched read the viewer, on the client.
 *
 * No `generateStaticParams`, like the profile's other routes: it renders per
 * request into the route's shell. A seed URL made every other URL's prefetch
 * the route's fallback shell, flagged for an upgrade, which Next re-requests
 * every 2s up to 3 times and Vercel never upgrades: about 140 extra requests
 * a day from profiles' Stats links, for about 10 Stats views a day
 * (`e2e/prefetch-retries.spec.ts`).
 */

export async function generateMetadata({
  params,
}: PageProps<'/u/[username]/stats/[year]'>): Promise<Metadata> {
  const { username, year } = await params;
  if (!parseStatsYear(year)) {
    return {};
  }
  const user = await getStatsUser(username);
  // Unknown: the 404 from the head on, so it never names the user
  if (user === null) {
    notFound();
  }
  if (isUnavailable(user)) {
    return {};
  }
  return { title: `A year of tvseri.es with ${user.username}` };
}

/**
 * The year's content column (the sidebar and the phone head are the
 * layout's, so a year switch keeps them). The shell is its skeleton; the
 * user's year renders in the Suspense child from cached loaders.
 */
export default function StatsPage({
  params,
}: PageProps<'/u/[username]/stats/[year]'>) {
  return (
    <div className="contents" data-testid="route-stats">
      {/* No animation of its own: with a prerendered shell, React starts no
          view transition for the year block's pair (`stats-glance`) unless
          the page has a boundary too (Next: "put the wrapper in page.tsx") */}
      <ViewTransition default="none">
        <Suspense fallback={<StatsBodySkeleton />}>
          <StatsRoute params={params} />
        </Suspense>
      </ViewTransition>
    </div>
  );
}

async function StatsRoute({
  params,
}: Readonly<{ params: PageProps<'/u/[username]/stats/[year]'>['params'] }>) {
  const { username, year: param } = await params;
  const year = parseStatsYear(param);
  if (!year) {
    notFound();
  }
  const user = await getStatsUser(username);
  if (user === null) {
    notFound();
  }
  // One URL per user: another spelling the API resolves goes to the
  // canonical one (malformed usernames never get here: the static 404)
  if (!isUnavailable(user) && user.username !== username) {
    permanentRedirect(statsPath(user.username, year));
  }
  const shownUser = isUnavailable(user) ? null : user;
  return <StatsBody user={shownUser} year={year} />;
}
