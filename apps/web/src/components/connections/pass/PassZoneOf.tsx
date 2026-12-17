'use client';

import type { AppConnectionCard } from '@tvseri.es/schemas';
import type { ReactNode } from 'react';

import type { PassView } from '@/lib/connections/passView';
import LiveZone from './LiveZone';
import { PassZone } from './Pass';
import RunZone from './RunZone';
import ScopeZone from './ScopeZone';
import SignedOutZone from './SignedOutZone';

/** The card's fields a pass's body reads */
export type ZoneCard = Readonly<
  Pick<
    AppConnectionCard,
    'broughtIn' | 'lastWatched' | 'reconnect' | 'scope' | 'sync' | 'week'
  >
>;

/** Being issued: only the indeterminate bar, so the pass is 122 */
const ISSUING = (
  <div className="mx-4 mt-2 mb-[15px]">
    <span className="relative block h-0.75 overflow-hidden rounded-full bg-white/16">
      <i className="pass-bar-slide absolute inset-y-0 left-0 w-[34%] rounded-full bg-white" />
    </span>
  </div>
);

/**
 * The body for the pass's zone (`passView`); null where the head is all it
 * shows (a first sync queued, a live one with nothing yet). A function, not
 * a component, so the head knows when it is alone.
 */
export default function passZoneBody({
  card,
  elsewhere,
  everything,
  fresh,
  view,
}: Readonly<{
  card: ZoneCard;
  /** Where it connects when this browser can't */
  elsewhere: string;
  everything: string | undefined;
  /** The zone just changed to this one */
  fresh: boolean;
  view: PassView;
}>): ReactNode {
  switch (view.zone) {
    case 'issuing':
      return ISSUING;
    case 'scope':
      return card.scope ? (
        <PassZone>
          <ScopeZone
            everything={everything}
            fresh={fresh}
            scope={card.scope}
            syncing={false}
          />
        </PassZone>
      ) : null;
    case 'syncing':
      return card.sync ? (
        <PassZone>
          <RunZone broughtIn={card.broughtIn} sync={card.sync} />
        </PassZone>
      ) : null;
    case 'live':
      return card.lastWatched || card.week ? (
        <PassZone>
          <LiveZone last={card.lastWatched} week={card.week} />
        </PassZone>
      ) : null;
    case 'signed-out':
      return (
        <PassZone>
          <SignedOutZone
            elsewhere={elsewhere}
            last={card.lastWatched}
            reconnect={card.reconnect}
            way={view.reconnect}
          />
        </PassZone>
      );
    default:
      return null;
  }
}
