'use client';

import { type ConnectionService, isManualSync } from '@tvseri.es/schemas';
import type { ReactNode } from 'react';
import AppTile from '@/components/brand/AppTile';
import FlashRing from '@/components/motion/FlashRing';
import SwapIn from '@/components/motion/SwapIn';
import type { BrowserSupport } from '@/lib/extension/browserSupport';
import useExtension from '@/lib/extension/useExtension';
import { connectedService } from '../../_lib/services';
import { appSurface } from '../../_lib/appState';
import { serviceCardPill } from '../../_lib/cardPill';
import type { ServiceCardStatus } from '../_lib/serviceCard';
import { serviceLook, serviceStateFrom } from '../../_lib/serviceState';
import { isSyncing, syncStopped } from '../../_lib/serviceSync';
import AppCard from './AppCard';
import AppHeader from './AppHeader';
import { StatePill } from './AppPill';
import { AppBody, AppToggle } from './AppsAccordion';
import HeaderSyncNow from './HeaderSyncNow';
import { BODY_STACK_CLASS } from './layout';
import { type ManualSync, ManualSyncContext } from './ManualSyncContext';
import ManualSyncPill from './ManualSyncPill';
import ServiceBody from './ServiceBody';
import { ServiceProvider } from './ServiceContext';
import ServicePairingBody from './ServicePairingBody';
import ServiceStatusLine from './ServiceStatusLine';
import useFirstSyncLanded from './useFirstSyncLanded';
import usePairing from './usePairing';
import useSyncAgainAt from './useSyncAgainAt';

/**
 * The first sync's ring round the card: outside its clipped box, in its
 * corners, grown 2% (8% of a card this wide would reach the next one).
 * None with reduced motion, as `FlashTarget`'s
 */
const FIRST_SYNC_RING = 'rounded-[20px] motion-reduce:hidden';

/**
 * A streaming service card's client half. Colour means data is flowing, so
 * a fresh link stays neutral until the first sync. This owns the pairing,
 * whose polled link stands in until the server's status shows it. A
 * manual-sync service (Disney+) says so, and its Sync now, on the closed
 * card too, goes through the extension (`ManualSyncContext`).
 */
export default function ServicePanel({
  activity = null,
  syncNow = false,
  browser,
  notThisShow = null,
  review = null,
  service: id,
  status: loaded,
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
}>) {
  const service = connectedService(id);
  const manual = isManualSync(id);
  const signedOut = loaded.connected && loaded.status === 'signed-out';
  const landed = loaded.connected && loaded.status === 'ok';
  // Every Sync now of a manual-sync service goes through the extension
  const extension = useExtension(
    id,
    !loaded.connected || signedOut || manual,
    browser,
  );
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
  // The whole history just landed: the card rings once as the live
  // activity rises in (the status dot pops with its new line)
  const firstSync = useFirstSyncLanded(
    status?.lastSyncedAt ?? null,
    status?.connected === true,
  );
  const surface = appSurface(look);
  const unavailable = surface === 'unavailable';

  // Only what the status line doesn't say (Connected, Unavailable, a
  // problem); how it connects (the extension) is said once, in the group's
  // heading
  const pill = serviceCardPill(state, status?.sync ?? null);
  const sync = status?.sync ?? null;
  // The closed card's main action, once linked: the first sync's waits for
  // How far back in the open card
  const first = status?.lastSyncedAt === null && sync === null;
  const running = isSyncing(sync);
  const headerSync =
    manual && landed ? (
      <HeaderSyncNow app={id} first={first} syncing={running} />
    ) : null;
  const pills = (
    <>
      <StatePill brand={id} pill={pill} />
      {manual ? <ManualSyncPill brand={id} /> : null}
      {headerSync}
    </>
  );
  // The line and the pill read the same check
  const stopped = syncStopped(sync);
  const statusLine = (
    <ServiceStatusLine
      lastSyncedAt={status?.lastSyncedAt ?? null}
      profile={status?.profileName ?? null}
      state={state}
      stopped={stopped}
    />
  );

  const body = pairing.code ? (
    <ServicePairingBody
      code={pairing.code}
      confirming={pairing.confirming}
      countdown={pairing.countdown}
      expired={pairing.expired}
      notice={pairing.notice}
      onCancel={pairing.cancel}
      onRenew={pairing.connect}
      onReopen={pairing.reopen}
    />
  ) : (
    <ServiceBody
      activity={activity}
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
  // Connect, the code, the link: each replaces the last in place (Disconnect
  // swaps back to Connect, the card staying open)
  let stage = 'idle';
  if (pairing.code) {
    stage = 'pairing';
  } else if (status) {
    stage = 'linked';
  }

  // A linked manual-sync service's Sync now, for the parts that offer it
  const requestedAt = sync?.requestedAt ?? null;
  // Only a manual-sync service waits between Sync nows: no timer for others
  const againAt = useSyncAgainAt(
    manual ? (status?.lastSyncedAt ?? null) : null,
  );
  const manualSync: ManualSync | null =
    manual && landed
      ? {
          againAt,
          extension: extension.check,
          pending: pairing.syncing || pairing.minting,
          sync: (since) => pairing.syncNow(since, requestedAt),
        }
      : null;

  return (
    <ServiceProvider service={id}>
      <ManualSyncContext value={manualSync}>
        {/* The ring sits beside the card: the card clips what passes its edge */}
        <div className="relative">
          <AppCard brand={id} surface={surface}>
            <AppHeader
              name={service.name}
              pills={pills}
              status={statusLine}
              tile={tile}
            >
              <AppToggle app={id} name={service.name} />
            </AppHeader>
            <AppBody app={id}>
              <SwapIn className={BODY_STACK_CLASS} swapKey={stage}>
                {body}
              </SwapIn>
            </AppBody>
          </AppCard>
          {firstSync === 0 ? null : (
            <FlashRing
              className={FIRST_SYNC_RING}
              grow={1.02}
              key={firstSync}
            />
          )}
        </div>
      </ManualSyncContext>
    </ServiceProvider>
  );
}
