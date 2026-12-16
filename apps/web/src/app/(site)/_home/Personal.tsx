import { cache } from 'react';

import { cookieViewer } from '@/auth/viewerContext';
import SetupHint from '@/components/setup/SetupHint';
import SetupRow from '@/components/setup/SetupRow';
import { passkeyOfferFor } from '@/lib/account/passkeys';
import { resolveRegion } from '@/lib/geo';
import { getHomeConnections } from '@/lib/home/homeConnections';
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
import { PAGE_COLUMN } from './frame';
import BecauseYouWatchedRow from './personal/BecauseYouWatchedRow';
import ContinueWatching from './personal/ContinueWatching';
import {
  STANDALONE_SYNC_FRAME,
  STANDALONE_SYNC_NOTE,
} from './personal/continueLayout';
import HomeHint from './personal/HomeHint';
import MoreGenreRow from './personal/MoreGenreRow';
import PasskeyOffer from './personal/PasskeyOffer';
import { ThisWeekEmpty } from './personal/SetupEmpty';
import SyncNoteLink from './personal/SyncNoteLink';
import ThisWeekRow from './personal/ThisWeekRow';

/**
 * The signed-in touches don't use `'use cache: private'`: in production it
 * keeps nothing across requests, only within one request (which `apiFetch`
 * already dedupes) and in the browser's router memory; the API marks these
 * routes `private` itself.
 */

/**
 * Home's one Finish setting up decision per request, for the card, the
 * passkey offer and This week's empty state: the profile and the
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

/**
 * The quiet passkey offer below Continue watching, on an account's first
 * day once setup is closed: its own hole (the client draws it after
 * hydration, so it holds no space before). Its read starts beside setup's.
 */
export async function PasskeySlot() {
  const ctx = await cookieViewer();
  const user = ctx ? await ctx.user() : null;
  if (!ctx || !user) {
    return null;
  }
  const [read, offersPasskey] = await Promise.all([
    homeSetup(),
    passkeyOfferFor(ctx, user.createdAt),
  ]);
  // only once setup is known to be closed: a failed read is not closed
  if (!read || read.setup !== null || !offersPasskey) {
    return null;
  }
  return (
    <div className={PAGE_COLUMN}>
      <PasskeyOffer userId={user.id} />
    </div>
  );
}

/**
 * Continue watching: its tile and lane, else nothing (or the sync note
 * alone). The row's reads start at once from the token, side by side with
 * the profile (`GET /me`), instead of one after the other. What it drew is
 * the next visit's placeholder (`HomeHint`; Continue watching keeps its
 * own, as marks can empty it).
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
  const [data, summary] = await Promise.all([continueWatching, connections]);
  const now = Date.now();
  const syncNote = summary
    ? planSyncNote({
        connections: summary,
        now,
        providers: viewer.user.watchProviders,
        username: viewer.user.username,
      })
    : null;
  const hasSyncNote = summary === null ? undefined : Boolean(syncNote);
  if (!data) {
    return (
      <>
        {syncNote ? (
          <div className={STANDALONE_SYNC_FRAME} data-slot="continue-sync-only">
            <SyncNoteLink className={STANDALONE_SYNC_NOTE} note={syncNote} />
          </div>
        ) : null}
        <HomeHint slot="none" syncNote={hasSyncNote} />
      </>
    );
  }
  const syncNoteNode = syncNote ? <SyncNoteLink note={syncNote} /> : null;
  return (
    <ContinueWatching
      count={data.count}
      first={data.first}
      hasSyncNote={hasSyncNote}
      items={data.items}
      now={now}
      second={data.second}
      syncNote={syncNoteNode}
      username={viewer.user.username}
    />
  );
}

/**
 * Its read starts from the token beside the profile, as Continue watching's
 * does; signed out, or with nothing airing this week, nothing at all (and the
 * week's hint says so for the next visit), but its empty state while Finish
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
