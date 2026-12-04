import { cookieViewer } from '@/auth/viewerContext';
import { resolveRegion } from '@/lib/geo';

import {
  getContinueWatching,
  getGetStarted,
  readThisWeek,
  viewerSession,
  withSummaries,
} from './data/personal';
import { getViewerRows } from './data/viewer';
import BecauseYouWatchedRow from './personal/BecauseYouWatchedRow';
import ContinueWatching from './personal/ContinueWatching';
import GetStarted from './personal/GetStarted';
import HomeHint from './personal/HomeHint';
import MoreGenreRow from './personal/MoreGenreRow';
import ThisWeekRow from './personal/ThisWeekRow';

/**
 * The signed-in touches: Suspense children that read the cookie's viewer
 * (`cookieViewer`). Signed out they render nothing. They don't use `'use cache:
 * private'`: in production it keeps
 * nothing across requests, only within one request (which `apiFetch`
 * already dedupes) and in the browser's router memory; the API marks these
 * routes `private` itself.
 */

/**
 * Right under the spotlight: Get started for a new user, else Continue
 * watching, else (an empty Up next) nothing. The row's reads start at once
 * from the token, side by side with the profile (`GET /me`), instead of one
 * after the other; a new user's Get started check follows the profile (it
 * needs the account's age). The other rows do the same through
 * `readAsViewer`. What it drew is the next visit's placeholder
 * (`HomeHint`; Continue watching keeps its own, as marks can empty it).
 */
export async function ContinueOrGetStarted() {
  const ctx = await cookieViewer();
  if (!ctx) {
    return null;
  }
  const continueWatching = getContinueWatching(ctx.accessToken);
  // Get started may win the slot; its failure is then nobody's
  continueWatching.catch(() => undefined);
  const viewer = await viewerSession(ctx);
  if (!viewer) {
    return null;
  }
  const status = await getGetStarted(viewer);
  if (status) {
    return (
      <>
        <GetStarted status={status} username={viewer.user.username} />
        <HomeHint slot="get-started" />
      </>
    );
  }
  const data = await continueWatching;
  if (!data) {
    return <HomeHint slot="none" />;
  }
  const now = Date.now();
  return (
    <ContinueWatching
      count={data.count}
      first={data.first}
      items={data.items}
      now={now}
      second={data.second}
      username={viewer.user.username}
    />
  );
}

/**
 * This week for you, under Continue watching: its read starts from the
 * token beside the profile, as Continue watching's does; signed out, or
 * with nothing airing this week, nothing at all (and the week's hint says
 * so for the next visit)
 */
export async function ThisWeekSection() {
  const ctx = await cookieViewer();
  if (!ctx) {
    return null;
  }
  const week = readThisWeek(ctx.accessToken, await resolveRegion());
  // a failed profile read is the slot's failure, not this one's
  week.catch(() => undefined);
  const viewer = await viewerSession(ctx);
  if (!viewer) {
    return null;
  }
  const items = await week;
  if (items.length === 0) {
    // the next first paint holds no space for it (`persistHomeHint.ts`)
    return <HomeHint weekCount={0} />;
  }
  return (
    <ThisWeekRow
      items={items}
      now={Date.now()}
      username={viewer.user.username}
    />
  );
}

type DayProps = Readonly<{ day: string }>;

/**
 * Because you watched X: the viewer's row as the page plans it
 * (`getViewerRows`: none of the shows drawn above it)
 */
export async function BecauseYouWatchedSection({ day }: DayProps) {
  const rows = await getViewerRows(await cookieViewer(), day);
  const data = rows && (await rows.becauseYouWatched);
  return data ? <BecauseYouWatchedRow data={data} /> : null;
}

/** More {genre}: the last row, none of the shows drawn above it */
export async function MoreGenreSection({ day }: DayProps) {
  const rows = await getViewerRows(await cookieViewer(), day);
  const data = rows && (await rows.moreGenre);
  return data ? <MoreGenreRow data={await withSummaries(data)} /> : null;
}
