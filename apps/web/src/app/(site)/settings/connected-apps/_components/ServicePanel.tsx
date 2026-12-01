'use client';

import type { ConnectionService } from '@tvseri.es/schemas';
import type { ReactNode } from 'react';
import AppTile from '@/components/brand/AppTile';
import FlashRing from '@/components/motion/FlashRing';
import SwapIn from '@/components/motion/SwapIn';
import type { BrowserSupport } from '@/lib/extension/browserSupport';
import useExtension from '@/lib/extension/useExtension';
import { connectedService } from '../../_lib/services';
import { isLive } from '../_lib/appState';
import { endedLine } from '../_lib/handoff';
import type { ServiceCardStatus } from '../_lib/serviceCard';
import { serviceLook, serviceStateFrom } from '../_lib/serviceState';
import { runOf } from '../_lib/serviceSync';
import AppRow from './AppRow';
import { AppBody, AppToggle } from './AppsAccordion';
import AppTint from './AppTint';
import { BODY_STACK_CLASS } from './layout';
import { ServiceRowTrail } from './RowTrails';
import ServiceBody from './ServiceBody';
import { ServiceProvider } from './ServiceContext';
import ServicePairingBody from './ServicePairingBody';
import ServiceStatusLine from './ServiceStatusLine';
import useFirstSyncLanded from './useFirstSyncLanded';
import usePairing from './usePairing';

/**
 * The first sync's ring round the row and its body: 2px inside the list
 * that clips it, grown 2% (8% of a row this wide would reach the next).
 * None with reduced motion, as `FlashTarget`'s
 */
const FIRST_SYNC_RING = 'inset-0.5 rounded-18 motion-reduce:hidden';

const NO_MARKS: ReadonlyArray<number> = [];

/**
 * A streaming service's row and body, the client half. Colour means data
 * is flowing, so a fresh link stays neutral until the first sync. This owns
 * the pairing, whose polled link stands in until the server's status shows
 * it.
 */
export default function ServicePanel({
  activity = null,
  syncNow = false,
  browser,
  notThisShow = null,
  review = null,
  service: id,
  status: loaded,
  weekMarks = NO_MARKS,
}: Readonly<{
  /** The live card's spotlight, week and list (server-rendered), once synced */
  activity?: ReactNode;
  /** Whether Sync now shows: the first sync, or an admin */
  syncNow?: boolean;
  /** Whether this browser can run the extension (from the request) */
  browser: BrowserSupport;
  /** The titles later syncs won't match (server-rendered), linked or not */
  notThisShow?: ReactNode;
  /** The review list of entries the sync couldn't settle (server-rendered) */
  review?: ReactNode;
  service: ConnectionService;
  status: ServiceCardStatus;
  /** When this week's marks were watched (`serviceCardPlan`) */
  weekMarks?: ReadonlyArray<number>;
}>) {
  const service = connectedService(id);
  const signedOut = loaded.connected && loaded.status === 'signed-out';
  const landed = loaded.connected && loaded.status === 'ok';
  const extension = useExtension(id, !loaded.connected || signedOut, browser);
  const pairing = usePairing(id, extension.id, landed);
  // The poll's link bridges the moment of linking (a relink after a
  // sign-out included) until the server's status shows it
  const status = pairing.linked ?? (loaded.connected ? loaded : null);
  const state = serviceStateFrom(
    status,
    pairing.code !== null,
    extension.check,
  );
  const look = serviceLook(state);
  // The whole history just landed: the row rings once as the live
  // activity rises in (the status dot pops with its new line)
  const firstSync = useFirstSyncLanded(
    status?.lastSyncedAt ?? null,
    status?.connected === true,
  );
  const live = isLive(look);
  const unavailable = look === 'unavailable';
  const run = runOf(status?.sync ?? null);
  const statusLine = (
    <ServiceStatusLine
      lastSyncedAt={status?.lastSyncedAt ?? null}
      profile={status?.profileName ?? null}
      run={run}
      state={state}
    />
  );

  const ended = pairing.ended ? endedLine(pairing.ended) : null;
  const body = pairing.code ? (
    <ServicePairingBody
      code={pairing.code}
      countdown={pairing.countdown}
      expired={pairing.expired}
      held={pairing.held}
      notice={pairing.notice}
      onCancel={pairing.cancel}
      onRenew={pairing.connect}
      onReopen={pairing.reopen}
    />
  ) : (
    <ServiceBody
      activity={activity}
      ended={ended}
      extension={extension.check}
      notThisShow={notThisShow}
      onConnect={pairing.connect}
      onDisconnected={pairing.forget}
      pending={pairing.minting}
      review={review}
      state={state}
      status={status}
      syncNow={syncNow}
    />
  );
  const tile = <AppTile app={id} muted={unavailable} />;
  const trail = (
    <ServiceRowTrail
      extension={extension.check}
      onConnect={pairing.connect}
      state={state}
      sync={status?.sync ?? null}
      syncNow={syncNow}
      toReview={status?.unresolvedCount}
      weekMarks={weekMarks}
    />
  );
  // Connect, the code, the link: each replaces the last in place (Disconnect
  // swaps back to Connect, the card staying open)
  let stage = 'idle';
  if (pairing.code) {
    stage = 'pairing';
  } else if (status) {
    stage = 'linked';
  }

  return (
    <ServiceProvider service={id}>
      {/* Behind and round the row and its body, in the list's item */}
      <AppTint app={id} live={live} />
      {firstSync === 0 ? null : (
        <FlashRing className={FIRST_SYNC_RING} grow={1.02} key={firstSync} />
      )}
      <AppRow name={service.name} status={statusLine} tile={tile} trail={trail}>
        <AppToggle app={id} name={service.name} />
      </AppRow>
      <AppBody app={id}>
        <SwapIn className={BODY_STACK_CLASS} swapKey={stage}>
          {body}
        </SwapIn>
      </AppBody>
    </ServiceProvider>
  );
}
