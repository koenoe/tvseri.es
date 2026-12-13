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
import { ContinueEmpty, ThisWeekEmpty } from './personal/SetupEmpty';
import SyncNoteLink from './personal/SyncNoteLink';
import ThisWeekRow from './personal/ThisWeekRow';

/**
 * The signed-in touches don't use `'use cache: private'`: in production it
 * keeps nothing across requests, only within one request (which `apiFetch`
 * already dedupes) and in the browser's router memory; the API marks these
 * routes `private` itself.
 */

/**
 * Finish setting up while it is open, then Continue watching: its tile and
 * lane, else (an empty Up next) its empty state while setup is open, else
 * nothing. Once setup is closed on an account's first day, the quiet passkey
 * offer sits here too. The row's reads start at once from the token, side by
 * side with the profile (`GET /me`), instead of one after the other; the setup
 * and passkey reads follow the profile (they need the account's age). What it
 * drew is the next visit's placeholder (`HomeHint`, `SetupHint`; Continue
 * watching keeps its own, as marks can empty it).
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
  const [setup, offersPasskey, data, summary] = await Promise.all([
    getSetup(viewer),
    passkeyOfferFor(viewer, viewer.user.createdAt),
    continueWatching,
    connections,
  ]);
  const hint = setupHintOf(setup);
  const setupRow = setup ? (
    <SetupRow className={PAGE_COLUMN} setup={setup} />
  ) : null;
  const passkeyOffer =
    !setup && offersPasskey ? (
      <div className={PAGE_COLUMN}>
        <PasskeyOffer userId={viewer.user.id} />
      </div>
    ) : null;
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
        {setupRow}
        {passkeyOffer}
        {syncNote ? (
          <div className={STANDALONE_SYNC_FRAME} data-slot="continue-sync-only">
            <SyncNoteLink className={STANDALONE_SYNC_NOTE} note={syncNote} />
          </div>
        ) : null}
        {setup ? <ContinueEmpty empty={setup.empty.continueWatching} /> : null}
        <HomeHint slot="none" syncNote={hasSyncNote} />
        <SetupHint setup={hint} />
      </>
    );
  }
  const syncNoteNode = syncNote ? <SyncNoteLink note={syncNote} /> : null;
  return (
    <>
      {setupRow}
      {passkeyOffer}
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
      <SetupHint setup={hint} />
    </>
  );
}

/**
 * Its read starts from the token beside the profile, as Continue watching's
 * does; signed out, or with nothing airing this week, nothing at all (and the
 * week's hint says so for the next visit), but its empty state while Finish
 * setting up is open (the same read as the row's, deduped)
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
  const [items, setup] = await Promise.all([week, getSetup(viewer)]);
  if (items.length === 0) {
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
