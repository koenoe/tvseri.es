'use client';

import type { AppConnectionDetail } from '@tvseri.es/schemas';
import type { ReactNode } from 'react';

import type { PassView } from '@/lib/connections/passView';
import { ReviewAskedContext } from '../ReviewAskedContext';
import type usePairing from '../usePairing';
import EarlierBlock from './EarlierBlock';
import OpenedPass from './OpenedPass';
import { BarSyncNow } from './PageSyncGroup';
import PassHead from './PassHead';
import PassPage from './PassPage';
import PassPairing from './PassPairing';
import PassStatus from './PassStatus';
import type { WebPassCard } from './ServicePass';
import type useDayPick from './useDayPick';
import type { WalletSlot } from './WalletContext';

/** A linked service's pass opened: its face again, then its blocks */
export default function LinkedPassPage({
  activity,
  asked,
  card,
  dayPick: { block, day, pressed },
  face,
  notThisShow,
  pairing,
  review,
  slot,
  syncing,
  tile,
  view,
}: Readonly<{
  activity: AppConnectionDetail['activity'];
  /** Presses of Review on its head: each opens the list */
  asked: number;
  card: WebPassCard;
  dayPick: ReturnType<typeof useDayPick>;
  /** The face's body, opened */
  face: ReactNode;
  notThisShow: ReactNode;
  pairing: ReturnType<typeof usePairing>;
  review: ReactNode;
  slot: WalletSlot;
  syncing: boolean;
  tile: ReactNode;
  view: PassView;
}>) {
  const { id, name } = card;
  const live = view.zone === 'live';
  // How far back: a first run under way says it on its face
  const since = view.zone === 'syncing' ? null : (card.sync?.since ?? null);
  const earlier =
    activity && (live || view.zone === 'signed-out') ? (
      <EarlierBlock
        activity={activity}
        block={block}
        day={day}
        onFace={live}
        pressed={pressed}
      />
    ) : null;
  const reviewList = review ? (
    <ReviewAskedContext value={asked}>{review}</ReviewAskedContext>
  ) : null;
  const status = <PassStatus status={view.status} />;
  const panelFace = (
    <>
      <PassHead name={name} status={status} tile={tile} />
      {face}
    </>
  );
  // Before a first sync, its Sync now is on the face with How far back: the
  // bar offers none of its own, which would ignore the day chosen
  const barAction = (away: boolean) =>
    (live || view.zone === 'head') && card.syncNow ? (
      <BarSyncNow away={away} service={id} syncing={syncing} />
    ) : null;
  return (
    <OpenedPass
      action={barAction}
      colours={card.colours}
      face={panelFace}
      id={id}
      name={name}
      slot={slot}
    >
      {slot.open ? (
        <PassPairing inPlace name={name} pairing={pairing} service={id} />
      ) : null}
      <PassPage
        card={card}
        earlier={earlier}
        notThisShow={notThisShow}
        onDisconnected={pairing.forget}
        review={reviewList}
        since={since}
      />
    </OpenedPass>
  );
}
