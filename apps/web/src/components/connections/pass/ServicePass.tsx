'use client';

import {
  type AppConnectionCard,
  type ConnectionService,
  isManualSync,
} from '@tvseri.es/schemas';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

import AppTile from '@/components/brand/AppTile';
import FlashRing from '@/components/motion/FlashRing';
import SwapIn from '@/components/motion/SwapIn';
import { connectLabel } from '@/lib/connections/cardWords';
import { passView } from '@/lib/connections/passView';
import type { ServiceCardStatus } from '@/lib/connections/serviceCard';
import { syncLine, syncResultLine } from '@/lib/connections/serviceSync';
import { connectedService } from '@/lib/connections/services';
import { isSyncing } from '@/lib/connections/syncState';
import type { BrowserSupport } from '@/lib/extension/browserSupport';
import useExtension from '@/lib/extension/useExtension';
import { appToggleId } from '../appToggleId';
import { type ManualSync, ManualSyncContext } from '../ManualSyncContext';
import { ServiceProvider } from '../ServiceContext';
import useFirstSyncLanded from '../useFirstSyncLanded';
import usePairing from '../usePairing';
import useSyncAgainAt from '../useSyncAgainAt';
import useSyncRefresh from '../useSyncRefresh';
import Pass from './Pass';
import PassHead from './PassHead';
import PassPage from './PassPage';
import PassPairing from './PassPairing';
import PassPlace from './PassPlace';
import PassSlot from './PassSlot';
import PassStatus from './PassStatus';
import passZoneBody, { type ZoneCard } from './PassZoneOf';
import ServiceRow from './ServiceRow';
import useFreshZone from './useFreshZone';
import useInlinePairing from './useInlinePairing';
import { useWalletSlot } from './WalletContext';

/** What a pass draws of the server's card (`webCardOf`) */
export type WebPassCard = ZoneCard &
  Readonly<
    Pick<
      AppConnectionCard,
      | 'colours'
      | 'connect'
      | 'id'
      | 'name'
      | 'pill'
      | 'profile'
      | 'state'
      | 'status'
      | 'syncNow'
    >
  >;

/**
 * What a run says as it moves (WCAG 4.1.3): queued, under way, its counts
 * once it ends, why it stopped. The face draws it; this says it. A running
 * run's counts roll on its face, unsaid; a sign-out is the body's to say
 */
const spokenSyncOf = (
  service: ReturnType<typeof connectedService>,
  { sync, unresolvedCount }: ServiceCardStatus,
  signedOut: boolean,
): string =>
  isSyncing(sync)
    ? (syncLine(service, sync, signedOut).lead ?? '')
    : // The review list as it stands, as the card counts it (`cardOf`)
      syncResultLine(
        service,
        sync,
        signedOut,
        unresolvedCount + (sync?.unresolvedOverflow ?? 0),
      );

export default function ServicePass({
  browser,
  card,
  notThisShow = null,
  review = null,
  status: loaded,
}: Readonly<{
  browser: BrowserSupport;
  card: WebPassCard;
  notThisShow?: ReactNode;
  review?: ReactNode;
  /** The link's scalars; null before one */
  status: ServiceCardStatus | null;
}>) {
  const id: ConnectionService = card.id;
  const service = connectedService(id);
  const manual = isManualSync(id);
  const signedOut = card.state === 'signed-out';
  const landed = loaded?.connected === true && loaded.status === 'ok';
  const extension = useExtension(
    id,
    !loaded?.connected || signedOut || manual,
    browser,
  );
  const pairing = usePairing(id, extension.id, landed);
  const sync = loaded?.sync ?? null;
  useSyncRefresh(id, sync);
  const slot = useWalletSlot(id);
  const inline = useInlinePairing(pairing);
  const issuing = pairing.linked !== null;
  const view = passView(
    {
      connect: card.connect,
      name: card.name,
      pill: card.pill,
      running: card.sync?.running != null,
      scope: card.scope !== null,
      state: card.state,
      status: card.status,
    },
    {
      confirming: pairing.confirming,
      extension: extension.check,
      issuing,
      pairing: pairing.code !== null,
    },
  );
  const fresh = useFreshZone(view.zone);
  // Before a first sync, its Sync now is on the face with How far back: the
  // page offers none of its own, which would ignore the day chosen
  const pageCard = view.zone === 'scope' ? { ...card, syncNow: null } : card;
  const firstSync = useFirstSyncLanded(
    loaded?.lastSyncedAt ?? null,
    loaded?.connected === true,
  );
  const againAt = useSyncAgainAt(
    manual ? (loaded?.lastSyncedAt ?? null) : null,
  );
  const manualSync: ManualSync | null =
    manual && landed
      ? {
          againAt,
          extension: extension.check,
          pending: pairing.syncing || pairing.minting,
          sync: (since) => pairing.syncNow(since, sync?.requestedAt ?? null),
        }
      : null;
  if (card.state === 'none' && !issuing) {
    return (
      <ServiceProvider service={id}>
        {inline.shown ? (
          <PassPairing name={card.name} pairing={inline.pairing} service={id} />
        ) : (
          <>
            <ServiceRow
              connectLabel={card.connect ?? connectLabel(card.name)}
              extension={extension.check}
              name={card.name}
              notThisShow={notThisShow}
              onConnect={pairing.connect}
              pairing={pairing.code !== null}
              ref={inline.rowRef}
              service={id}
            />
            <PassPairing
              name={card.name}
              pairing={inline.pairing}
              service={id}
            />
          </>
        )}
      </ServiceProvider>
    );
  }
  const behind = slot?.depth === 'behind';
  // A still wallet's heads are plain (an h3): nothing to press
  const toggle = slot?.press
    ? {
        chevron: !behind,
        controls: slot.pageId,
        expanded: slot.open,
        id: appToggleId(id),
        onToggle: slot.press,
      }
    : null;
  const zone = behind
    ? null
    : passZoneBody({
        card,
        elsewhere: service.copy.unavailable,
        everything: service.copy.everything,
        fresh,
        view,
      });
  const alone = zone === null && !behind;
  const passSlot = (
    <PassSlot
      connect={card.connect}
      onConnect={pairing.connect}
      pending={pairing.minting}
      pill={card.pill}
      service={id}
      slot={view.slot}
    />
  );
  const passStatus = <PassStatus status={view.status} />;
  const tile = (
    <span className={view.zone === 'issuing' ? 'pass-breathe flex' : 'flex'}>
      <AppTile app={id} size="pass" />
    </span>
  );
  // How far back (§1.3, item 3): a first run under way says it on its face
  const since = view.zone === 'syncing' ? null : (card.sync?.since ?? null);
  const page =
    slot?.open && slot.pageNode
      ? createPortal(
          <PassPage
            card={pageCard}
            notThisShow={notThisShow}
            onDisconnected={pairing.forget}
            review={review}
            since={since}
            syncing={isSyncing(sync)}
          />,
          slot.pageNode,
        )
      : null;
  const spokenSync = loaded?.connected
    ? spokenSyncOf(service, loaded, signedOut)
    : '';
  return (
    <ServiceProvider service={id}>
      <ManualSyncContext value={manualSync}>
        <PassPlace id={id}>
          <Pass
            className={behind ? 'h-full' : undefined}
            colours={card.colours}
            depth={slot?.depth ?? 'front'}
          >
            {view.zone === 'issuing' ? (
              <i className="pass-sweep pointer-events-none absolute inset-y-[-20%] left-0 w-[45%]" />
            ) : null}
            <PassHead
              alone={alone}
              name={card.name}
              slot={passSlot}
              status={passStatus}
              tile={tile}
              toggle={toggle}
            />
            <SwapIn swapKey={view.zone}>{zone}</SwapIn>
          </Pass>
          <p className="sr-only" role="status">
            {spokenSync}
          </p>
          {firstSync === 0 ? null : (
            <FlashRing
              className="rounded-[22px] motion-reduce:hidden"
              grow={1.02}
              key={firstSync}
            />
          )}
        </PassPlace>
        {page}
        <PassPairing name={card.name} pairing={pairing} service={id} />
      </ManualSyncContext>
    </ServiceProvider>
  );
}
