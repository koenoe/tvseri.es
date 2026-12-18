'use client';

import type { AppConnectionCard } from '@tvseri.es/schemas';
import type { ComponentProps, ReactNode } from 'react';

import type { PassView } from '@/lib/connections/passView';
import LiveZone, { type DayPick } from './LiveZone';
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

/** Being issued: only the indeterminate bar */
const ISSUING = (
  <div className="mx-4 mt-2 mb-[15px]">
    <span className="relative block h-0.75 overflow-hidden rounded-full bg-white/16">
      <i className="pass-bar-slide absolute inset-y-0 left-0 w-[34%] rounded-full bg-white" />
    </span>
  </div>
);

/**
 * The body for the pass's zone (`passView`); null where the head is all it
 * shows (a first sync queued, a live one with nothing yet)
 */
export default function passZoneBody({
  card,
  elsewhere,
  everything,
  fresh,
  opened,
  pick,
  reconnect,
  scope,
  view,
}: Readonly<{
  card: ZoneCard;
  /** Where it connects when this browser can't */
  elsewhere: string;
  everything: string | undefined;
  /** The zone just changed to this one */
  fresh: boolean;
  /** On an opened pass: its week and its title can be pressed */
  opened: boolean;
  pick: DayPick | null;
  /** The signed-out face's own Connect again */
  reconnect: ReactNode;
  /** How far back, as chosen */
  scope: Readonly<
    Pick<ComponentProps<typeof ScopeZone>, 'choice' | 'onChoice'>
  >;
  view: PassView;
}>): ReactNode {
  switch (view.zone) {
    case 'issuing':
      return ISSUING;
    case 'scope':
      return card.scope ? (
        <PassZone>
          <ScopeZone
            choice={scope.choice}
            everything={everything}
            fresh={fresh}
            onChoice={scope.onChoice}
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
        <LiveZone
          last={card.lastWatched}
          opened={opened}
          pick={opened ? pick : null}
          week={card.week}
        />
      ) : null;
    case 'signed-out':
      return (
        <PassZone>
          <SignedOutZone
            action={reconnect}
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
