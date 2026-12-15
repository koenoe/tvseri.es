import { cookieViewer } from '@/auth/viewerContext';
import { passkeyOfferFor } from '@/lib/account/passkeys';
import { resolveRegion } from '@/lib/geo';
import { getHomeConnections } from '@/lib/home/homeConnections';
import { planSyncNote } from '@/lib/home/syncNote';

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
import {
  STANDALONE_SYNC_FRAME,
  STANDALONE_SYNC_NOTE,
} from './personal/continueLayout';
import GetStarted from './personal/GetStarted';
import HomeHint from './personal/HomeHint';
import MoreGenreRow from './personal/MoreGenreRow';
import PasskeyOffer from './personal/PasskeyOffer';
import SyncNoteLink from './personal/SyncNoteLink';
import ThisWeekRow from './personal/ThisWeekRow';

/**
 * The signed-in touches don't use `'use cache: private'`: in production it
 * keeps nothing across requests, only within one request (which `apiFetch`
 * already dedupes) and in the browser's router memory; the API marks these
 * routes `private` itself.
 */

/**
 * Get started for a new user, else Continue watching, else (an empty Up next)
 * nothing. The row's reads start at once from the token, side by side with the
 * profile (`GET /me`), instead of one after the other; a new user's Get started
 * check follows the profile (it needs the account's age), and so does the
 * passkey offer under it (read only on the account's first day). What it
 * drew is the next visit's placeholder (`HomeHint`; Continue watching keeps
 * its own, as marks can empty it).
 */
export async function ContinueOrGetStarted() {
  const ctx = await cookieViewer();
  if (!ctx) {
    return null;
  }
  const continueWatching = getContinueWatching(ctx.accessToken);
  const connections = getHomeConnections(ctx.accessToken);
  // Get started may win the slot; its failure is then nobody's
  continueWatching.catch(() => undefined);
  const viewer = await viewerSession(ctx);
  if (!viewer) {
    return null;
  }
  const [status, offersPasskey] = await Promise.all([
    getGetStarted(viewer),
    passkeyOfferFor(viewer, viewer.user.createdAt),
  ]);
  if (status) {
    const offer = offersPasskey ? (
      <PasskeyOffer userId={viewer.user.id} />
    ) : null;
    return (
      <>
        <GetStarted
          offer={offer}
          status={status}
          username={viewer.user.username}
        />
        {offersPasskey ? null : (
          <HomeHint passkeyOffer={false} slot="get-started" />
        )}
      </>
    );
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
 * week's hint says so for the next visit)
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
