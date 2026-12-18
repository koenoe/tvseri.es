'use client';

import type { AppConnectionDetail } from '@tvseri.es/schemas';
import { useState } from 'react';

import AppTile from '@/components/brand/AppTile';
import SwapIn from '@/components/motion/SwapIn';
import {
  type LinkedPlexCard,
  plexPassView,
} from '@/lib/connections/plexPassView';
import type { PlexState } from '@/lib/connections/plexState';
import { oweFocus } from '../appToggleId';
import usePlexSettings from '../usePlexSettings';
import usePlexUrl from '../usePlexUrl';
import EarlierBlock from './EarlierBlock';
import OpenedPass from './OpenedPass';
import Pass, { PassFace } from './Pass';
import PassHead, { passLinkOf } from './PassHead';
import PassPlace from './PassPlace';
import PassStatus from './PassStatus';
import PlexPage from './PlexPage';
import { PLEX_PAUSE_ID } from './PlexPauseRow';
import plexZoneBody from './PlexZone';
import useDayPick from './useDayPick';
import useFreshZone from './useFreshZone';
import usePlexActions from './usePlexActions';
import { useWalletSlot } from './WalletContext';

const TILE = (
  <span className="flex">
    <AppTile app="plex" size="pass" />
  </span>
);

/** Plex sends its plays itself: nothing to sync */
const noAction = () => null;

/**
 * Plex on Connected apps while linked: a pass in the wallet beside the
 * services (`passes-spec` §1.7), in Plex's colours from the server's card
 * (`plexCardAnswer`). Pause and whose plays count change in the same frame
 * (`usePlexSettings`); the URL is fetched only on Show or Copy and lives
 * only on screen (`usePlexUrl`).
 */
export default function PlexPass({
  activity = null,
  card,
  lastReceivedAt,
}: Readonly<{
  /** What it brought in lately, for Earlier and a pressed day; null before any */
  activity?: AppConnectionDetail['activity'];
  card: LinkedPlexCard;
  /** Its last scrobble; null before any */
  lastReceivedAt: number | null;
}>) {
  const { who } = card.options;
  const settings = usePlexSettings({
    onlyAccountId: who.choice === 'me' ? who.me.accountId : null,
    paused: card.options.pause.on,
  });
  const url = usePlexUrl();
  const account = usePlexActions({
    actions: card.actions,
    forget: url.forget,
    showFresh: url.showFresh,
  });
  const slot = useWalletSlot('plex');
  const open = slot?.open === true;
  const { block, day, pick, pressed } = useDayPick('plex');
  const facts = {
    lastReceivedAt,
    paused: settings.paused,
    urlWorks: card.state !== 'broken',
  };
  const view = plexPassView(facts);
  // The fix rings once as a URL turns refused
  const freshLook = useFreshZone(view.look);
  const [rang, setRang] = useState<PlexState | null>(null);
  const fresh = freshLook && rang !== view.look;
  const rung = () => setRang(view.look);
  // The switch among the options and Resume above them take each other's
  // place: focus goes with it, the page stays (`HoldsPlace`)
  const togglePause = () => {
    oweFocus(PLEX_PAUSE_ID, { preventScroll: true });
    settings.setPaused(!settings.paused);
  };
  const zoneOf = (opened: boolean) => (
    <SwapIn swapKey={view.zone}>
      {plexZoneBody({
        card,
        fix: { onFix: account.fix, pending: account.pending },
        fresh,
        onRung: rung,
        opened,
        pick,
        url,
        zone: view.zone,
      })}
    </SwapIn>
  );
  const link = passLinkOf(slot, 'plex');
  const live = view.zone === 'live';
  const status = <PassStatus status={view.status} />;
  const earlier =
    activity && view.settled ? (
      <EarlierBlock
        activity={activity}
        block={block}
        day={day}
        onFace={live}
        pressed={pressed}
      />
    ) : null;
  const panelFace = (
    <>
      <PassHead name={card.name} status={status} tile={TILE} />
      {zoneOf(true)}
    </>
  );
  return (
    <>
      <PassPlace id="plex">
        <Pass colours={card.colours}>
          <PassHead link={link} name={card.name} status={status} tile={TILE} />
          <PassFace slot={slot}>{zoneOf(open)}</PassFace>
        </Pass>
      </PassPlace>
      {slot?.press && (slot.seen || open) ? (
        <OpenedPass
          action={noAction}
          colours={card.colours}
          face={panelFace}
          id="plex"
          name={card.name}
          slot={slot}
        >
          <PlexPage
            account={account}
            card={card}
            earlier={earlier}
            settings={settings}
            togglePause={togglePause}
            url={url}
            view={view}
          />
        </OpenedPass>
      ) : null}
    </>
  );
}
