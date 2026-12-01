'use client';

import type { ConnectionLatest } from '@tvseri.es/schemas';
import type { ReactNode } from 'react';

import SwapIn from '@/components/motion/SwapIn';
import cn from '@/lib/cn';

import LocalMoment from '../../_components/LocalMoment';
import type { ServiceCardStatus } from '../_lib/serviceCard';
import { BODY_STACK_CLASS, OPTIONS_CLASS } from './layout';
import { useManualSync } from './ManualSyncContext';
import OptionRow from './OptionRow';
import ServiceAccountActions from './ServiceAccountActions';
import ServiceConnectActions from './ServiceConnectActions';
import { useConnectedService } from './ServiceContext';
import ServiceSyncRow from './ServiceSyncRow';

/** The newest entry in the profile's history, like Plex's last scrobble. */
function LatestEntry({ latest }: Readonly<{ latest: ConnectionLatest }>) {
  return (
    <div className="flex items-baseline justify-between gap-4 rounded-12 bg-black/28 px-4 py-3">
      <p className="min-w-0 truncate text-body-sm text-white">
        <b>{latest.title}</b>
        {latest.episodeTitle ? <> — {latest.episodeTitle}</> : null}
      </p>
      <span className="shrink-0 text-meta text-white/60">
        <LocalMoment at={latest.watchedAt} prefix="Watched " style="at" />
      </span>
    </div>
  );
}

const profileLine = ({
  profileName,
  total,
}: Pick<ServiceCardStatus, 'profileName' | 'total'>): string =>
  [
    profileName ?? 'Your profile',
    total === null
      ? null
      : `${total.toLocaleString('en-GB')} episodes in its history`,
  ]
    .filter(Boolean)
    .join(' · ');

/**
 * A manual-sync service's Sync now goes through the extension: where this
 * browser can't take it (no extension, one too old, a browser it can't run
 * in), what's needed leads the body, as Connect's does, and the sync row
 * has no button
 */
function ManualSyncNeeds() {
  const manual = useManualSync();
  if (
    !manual ||
    manual.extension === 'present' ||
    manual.extension === 'checking'
  ) {
    return null;
  }
  return (
    <ServiceConnectActions
      extension={manual.extension}
      label="Sync now"
      onConnect={noop}
      pending={false}
      verb="sync"
    />
  );
}

/** The disabled Sync now beside the reason: nothing to do on a press */
const noop = () => undefined;

/**
 * The connected body: once synced, the live activity (as Plex's); before
 * that, the history's newest entry from the link. Then the profile (for a
 * service that has profiles), the sync row, the review list and Disconnect.
 */
export default function ServiceConnectedBody({
  activity,
  syncNow,
  live,
  notThisShow,
  onDisconnected,
  reconnecting,
  review,
  status,
}: Readonly<{
  activity: ReactNode;
  syncNow: boolean;
  live: boolean;
  /** The titles later syncs won't match, above the review list */
  notThisShow: ReactNode;
  onDisconnected: () => void;
  /** The reconnect block leads the body: it says why nothing syncs */
  reconnecting: boolean;
  review: ReactNode;
  status: ServiceCardStatus;
}>) {
  const { copy, hairline } = useConnectedService();
  const { lastSyncedAt, latest } = status;
  const options = cn(OPTIONS_CLASS, live && hairline);
  const profile = profileLine(status);
  // The first sync turns the link's newest entry into the live activity:
  // the taller activity rises in as the line leaves at once. Never an
  // empty wrapper, which would add the body's gap
  let lead: ReactNode = null;
  if (live) {
    lead = activity;
  } else if (latest) {
    lead = <LatestEntry latest={latest} />;
  }
  const leadKey = live ? 'live' : 'latest';
  return (
    <>
      <ManualSyncNeeds />
      {lead ? (
        <SwapIn className={BODY_STACK_CLASS} swapKey={leadKey}>
          {lead}
        </SwapIn>
      ) : null}
      <div className={options}>
        {copy.profileTitle === null ? null : (
          <OptionRow description={profile} title={copy.profileTitle} />
        )}
        <ServiceSyncRow
          lastSyncedAt={lastSyncedAt}
          reconnecting={reconnecting}
          resumeFrom={status.resumeFrom}
          sync={status.sync}
          syncNow={syncNow}
          toReview={status.unresolvedCount}
          total={status.total}
        />
      </div>
      {notThisShow}
      {review}
      <ServiceAccountActions
        onDisconnected={onDisconnected}
        signedOut={reconnecting}
      />
    </>
  );
}
