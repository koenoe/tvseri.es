'use client';

import type { AppConnectionDetail } from '@tvseri.es/schemas';
import { type ReactNode, useState } from 'react';

import AppTile from '@/components/brand/AppTile';
import FlashRing from '@/components/motion/FlashRing';
import SwapIn from '@/components/motion/SwapIn';
import type { PassView } from '@/lib/connections/passView';
import type { ServiceCardStatus } from '@/lib/connections/serviceCard';
import { syncLine, syncResultLine } from '@/lib/connections/serviceSync';
import { connectedService } from '@/lib/connections/services';
import type { SyncScopeChoice } from '@/lib/connections/syncScope';
import { isSyncing } from '@/lib/connections/syncState';
import useFirstSyncLanded from '../useFirstSyncLanded';
import type usePairing from '../usePairing';
import LinkedPassPage from './LinkedPassPage';
import Pass, { PassFace } from './Pass';
import { ConnectAgain, ReviewCue } from './PassActions';
import PassHead, { passLinkOf } from './PassHead';
import PassPairing from './PassPairing';
import PassPlace from './PassPlace';
import PassStatus from './PassStatus';
import passZoneBody from './PassZoneOf';
import type { WebPassCard } from './ServicePass';
import useDayPick from './useDayPick';
import { useWalletSlot } from './WalletContext';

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

/**
 * A linked service's pass, or one being issued: its place in the stack, and
 * its page once it opens (`LinkedPassPage`). The face is drawn in both, its
 * zone by `view`.
 */
export default function LinkedPass({
  activity,
  card,
  fresh,
  notThisShow,
  pairing,
  review,
  status: loaded,
  view,
}: Readonly<{
  activity: AppConnectionDetail['activity'];
  card: WebPassCard;
  /** Its face just turned to this zone */
  fresh: boolean;
  notThisShow: ReactNode;
  pairing: ReturnType<typeof usePairing>;
  review: ReactNode;
  status: ServiceCardStatus | null;
  view: PassView;
}>) {
  const { id, name } = card;
  const service = connectedService(id);
  const signedOut = card.state === 'signed-out';
  const slot = useWalletSlot(id);
  const open = slot?.open === true;
  const dayPick = useDayPick(id);
  const [asked, setAsked] = useState(0);
  const [choice, setChoice] = useState<SyncScopeChoice | null>(null);
  const firstSync = useFirstSyncLanded(
    loaded?.lastSyncedAt ?? null,
    loaded?.connected === true,
  );
  const live = view.zone === 'live';
  const issuing = view.zone === 'issuing';
  // While the extension is asked, the face already holds its room
  const reconnect =
    signedOut &&
    (view.reconnect === 'button' || view.reconnect === null) &&
    card.connect
      ? { label: card.connect, pairing }
      : null;
  const cue = live ? card.reviewCue : null;
  // The opened pass, with its review list out
  const askReview = () => {
    setAsked((times) => times + 1);
    slot?.press?.();
  };
  const headAction =
    reconnect && view.reconnect === 'button' ? (
      <ConnectAgain {...reconnect} size="sm" />
    ) : cue && slot?.press ? (
      <ReviewCue label={cue.button} onPress={askReview} />
    ) : null;
  const tile = (
    <span className={issuing ? 'pass-breathe flex' : 'flex'}>
      <AppTile app={id} size="pass" />
    </span>
  );
  const zoneOf = (opened: boolean) => (
    <SwapIn swapKey={view.zone}>
      {passZoneBody({
        card,
        elsewhere: service.copy.unavailable,
        everything: service.copy.everything,
        fresh,
        opened,
        pick: dayPick.pick,
        reconnect: reconnect ? <ConnectAgain {...reconnect} size="md" /> : null,
        scope: { choice, onChoice: setChoice },
        view,
      })}
    </SwapIn>
  );
  const link = passLinkOf(slot, id);
  const listStatus = (
    <PassStatus cue={cue?.line ?? null} status={view.status} />
  );
  const face = zoneOf(true);
  const running = isSyncing(loaded?.sync ?? null);
  const spokenSync = loaded?.connected
    ? spokenSyncOf(service, loaded, signedOut)
    : '';
  return (
    <>
      <PassPlace id={id}>
        <Pass colours={card.colours}>
          {issuing ? (
            <i className="pass-sweep pointer-events-none absolute inset-y-[-20%] left-0 w-[45%]" />
          ) : null}
          <PassHead
            action={headAction}
            link={link}
            name={name}
            status={listStatus}
            tile={tile}
          />
          <PassFace slot={slot}>{zoneOf(open)}</PassFace>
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
      {slot?.press && (slot.seen || open) ? (
        <LinkedPassPage
          activity={activity}
          asked={asked}
          card={card}
          dayPick={dayPick}
          face={face}
          notThisShow={notThisShow}
          pairing={pairing}
          review={review}
          slot={slot}
          syncing={running}
          tile={tile}
          view={view}
        />
      ) : null}
      {/* Opened, the code and its steps are the page's first block; in the
          stack they stand beside it (from 1280) */}
      {open ? null : <PassPairing name={name} pairing={pairing} service={id} />}
    </>
  );
}
