import { cache } from 'react';

import { cookieViewer } from '@/auth/viewerContext';
import SetupHint from '@/components/setup/SetupHint';
import SetupRow from '@/components/setup/SetupRow';
import { PAGE_COLUMN } from '@/components/ui/page/pageColumn';
import { connectedAppHref } from '@/lib/connections/connectedAppHref';
import { passVars } from '@/lib/connections/passVars';
import { resolveRegion } from '@/lib/geo';
import { getHomeConnections } from '@/lib/home/homeConnections';
import { type HomeSyncStrip, loadSyncStrip } from '@/lib/home/loadSyncStrip';
import { planSyncNote } from '@/lib/home/syncNote';
import { setupHintOf } from '@/lib/welcome/setupHint';
import {
  getContinueWatching,
  getSetup,
  readThisWeek,
  viewerSession,
  withSummaries,
} from './data/personal';
import { getViewerRows } from './data/viewer';
import BecauseYouWatchedRow from './personal/BecauseYouWatchedRow';
import ContinueWatching from './personal/ContinueWatching';
import HomeHint from './personal/HomeHint';
import MoreGenreRow from './personal/MoreGenreRow';
import { ThisWeekEmpty } from './personal/SetupEmpty';
import SyncNoteLink from './personal/SyncNoteLink';
import SyncStrip from './personal/SyncStrip';
import ThisWeekRow from './personal/ThisWeekRow';

/**
 * The signed-in touches don't use `'use cache: private'`: in production it
 * keeps nothing across requests, only within one request (which `apiFetch`
 * already dedupes) and in the browser's router memory; the API marks these
 * routes `private` itself.
 */

/**
 * Home's one Finish setting up decision per request, for the card and
 * This week's empty state: the profile and the
 * connections first (`GET /me`, `GET /me/connections`, both shared with
 * Continue watching), then `GET /me/setup` only while they don't say it's
 * closed (`setupKnownClosed`). null signed out or when the profile can't be
 * read: nothing is known, so nothing draws and no hint is written.
 */
const homeSetup = cache(async () => {
  const ctx = await cookieViewer();
  if (!ctx) {
    return null;
  }
  const [user, connections] = await Promise.all([
    ctx.user(),
    getHomeConnections(ctx.accessToken),
  ]);
  if (!user) {
    return null;
  }
  const session = { accessToken: ctx.accessToken, user };
  const region = await resolveRegion(user);
  return { session, setup: await getSetup(session, region, connections) };
});

/**
 * Finish setting up while it is open, in its own hole above Continue
 * watching, so its read never holds that row back. What it drew is the next
 * visit's placeholder (`SetupHint`), closed too.
 */
export async function SetupSlot() {
  const read = await homeSetup();
  // not known (the read failed): nothing drawn, the hint left as it was
  if (!read || read.setup === undefined) {
    return null;
  }
  const { setup } = read;
  const hint = setupHintOf(setup);
  return (
    <>
      {setup ? <SetupRow className={PAGE_COLUMN} setup={setup} /> : null}
      <SetupHint setup={hint} />
    </>
  );
}

/** The strip's client props: the pass's colours as CSS, the run only while it runs (the poll's) */
function syncStripNode({ colours, parts, plan, posters, sync }: HomeSyncStrip) {
  const posterProps = posters.map(({ poster, seriesId }) => ({
    poster,
    seriesId,
  }));
  return (
    <SyncStrip
      count={plan.count}
      href={connectedAppHref(plan.service)}
      kind={plan.kind}
      line={parts.line}
      posters={posterProps}
      service={plan.service}
      sync={plan.kind === 'running' ? sync : null}
      title={parts.title}
      vars={passVars(colours)}
    />
  );
}

/** Which first sync the strip says is done; null while one runs */
const finishedSyncOf = ({ plan, sync }: HomeSyncStrip) =>
  plan.kind === 'first-done' ? `${plan.service} ${sync?.finishedAt}` : null;

const NOTHING_TO_CONTINUE = {
  count: 0,
  first: null,
  items: [],
  second: null,
} as const;

/**
 * Continue watching: its tile and lane, else nothing: the sync note has
 * its place in the row's head, never alone. The row's reads start at once from the token, side by side with
 * the profile (`GET /me`), instead of one after the other. What it drew is
 * the next visit's placeholder (`HomeHint`; Continue watching keeps its
 * own, as marks can empty it). A first sync's strip heads its side column,
 * or takes the row's place without it; its status read starts once the
 * links and the profile are in, beside the row's.
 */
export async function ContinueWatchingSlot() {
  const ctx = await cookieViewer();
  if (!ctx) {
    return null;
  }
  const continueWatching = getContinueWatching(ctx.accessToken);
  const connections = getHomeConnections(ctx.accessToken);
  // a failed profile read is the slot's failure, not these
  continueWatching.catch(() => undefined);
  const viewer = await viewerSession(ctx);
  if (!viewer) {
    return null;
  }
  const now = Date.now();
  const stripRead = connections
    .then((summary) =>
      summary
        ? loadSyncStrip(ctx.accessToken, summary, viewer.user, now)
        : null,
    )
    // the strip never fails the row
    .catch(() => null);
  const [data, summary, strip] = await Promise.all([
    continueWatching,
    connections,
    stripRead,
  ]);
  const syncNote = summary
    ? planSyncNote({
        connections: summary,
        now,
        providers: viewer.user.watchProviders,
        stripClosedAt: viewer.user.firstSyncClosedAt,
        username: viewer.user.username,
      })
    : null;
  const hasSyncNote = summary === null ? undefined : Boolean(syncNote);
  const hasSyncStrip = summary === null ? undefined : Boolean(strip);
  const syncStrip = strip ? syncStripNode(strip) : null;
  const finishedSync = strip ? finishedSyncOf(strip) : null;
  const { count, first, items, second } = data ?? NOTHING_TO_CONTINUE;
  const syncNoteNode = syncNote ? (
    <SyncNoteLink note={syncNote} now={now} />
  ) : null;
  return (
    <ContinueWatching
      count={count}
      finishedSync={finishedSync}
      first={first}
      hasSyncNote={hasSyncNote}
      hasSyncStrip={hasSyncStrip}
      items={items}
      now={now}
      second={second}
      syncNote={syncNoteNode}
      syncStrip={syncStrip}
      username={viewer.user.username}
    />
  );
}

/**
 * Its read starts from the token beside the profile, as Continue watching's
 * does; signed out, or with under three series airing this week
 * (`thisWeekOf`), nothing at all (and the week's hint says so for the next
 * visit), but its empty state while Finish
 * setting up is open: setup is read only then (`homeSetup`, shared with the
 * card), so it never holds the tickets back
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
    const setup = (await homeSetup())?.setup;
    // the next first paint holds no space for it (`persistHomeHint.ts`), or
    // its empty state while setup is open (`data-setup`)
    return (
      <>
        {setup ? <ThisWeekEmpty empty={setup.empty.thisWeek} /> : null}
        <HomeHint weekCount={0} />
      </>
    );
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

export async function BecauseYouWatchedSection({ day }: DayProps) {
  const rows = await getViewerRows(await cookieViewer(), day);
  const data = rows && (await rows.becauseYouWatched);
  return data ? <BecauseYouWatchedRow data={data} /> : null;
}

export async function MoreGenreSection({ day }: DayProps) {
  const rows = await getViewerRows(await cookieViewer(), day);
  const data = rows && (await rows.moreGenre);
  return data ? <MoreGenreRow data={await withSummaries(data)} /> : null;
}
