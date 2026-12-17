'use client';

import { useState } from 'react';
import { createPortal } from 'react-dom';

import AppTile from '@/components/brand/AppTile';
import SwapIn from '@/components/motion/SwapIn';
import {
  type LinkedPlexCard,
  plexPassView,
} from '@/lib/connections/plexPassView';
import type { PlexState } from '@/lib/connections/plexState';
import AppPill from '../AppPill';
import { appToggleId, oweFocus } from '../appToggleId';
import usePlexHint from '../usePlexHint';
import usePlexSettings from '../usePlexSettings';
import usePlexUrl from '../usePlexUrl';
import Pass from './Pass';
import PassHead from './PassHead';
import PassPlace from './PassPlace';
import PassStatus from './PassStatus';
import PlexPage from './PlexPage';
import { PLEX_PAUSE_ID } from './PlexPauseRow';
import plexZoneBody from './PlexZone';
import useFreshZone from './useFreshZone';
import usePlexActions from './usePlexActions';
import { useWalletSlot } from './WalletContext';

const TILE = (
  <span className="flex">
    <AppTile app="plex" size="pass" />
  </span>
);

/**
 * Plex on Connected apps while linked: a pass in the wallet beside the
 * services (`passes-spec` §1.7), in Plex's colours from the server's card
 * (`plexCardAnswer`). Pause and whose plays count change in the same frame
 * (`usePlexSettings`); the URL is fetched only on Show or Copy and lives
 * only on screen (`usePlexUrl`). Its page opens in place under the wallet.
 */
export default function PlexPass({
  card,
  lastReceivedAt,
}: Readonly<{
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
  const behind = slot?.depth === 'behind';
  const open = slot?.open === true;
  const facts = {
    lastReceivedAt,
    paused: settings.paused,
    urlWorks: card.state !== 'broken',
  };
  const view = plexPassView(facts, open);
  usePlexHint(view.look);
  // The fix rings once as a URL turns refused, not each time the page
  // shuts and its face shows the fix again
  const freshLook = useFreshZone(view.look);
  const [rang, setRang] = useState<PlexState | null>(null);
  const fresh = freshLook && rang !== view.look;
  const rung = () => setRang(view.look);
  // The switch moves between the face and the page, or goes with a closed
  // page: focus follows it, or waits on the head
  const togglePause = () => {
    const next = !settings.paused;
    const after = plexPassView({ ...facts, paused: next }, open).pause;
    if (after !== view.pause) {
      if (after) {
        oweFocus(PLEX_PAUSE_ID);
      } else {
        document.getElementById(appToggleId('plex'))?.focus();
      }
    }
    settings.setPaused(next);
  };
  const toggle = slot?.press
    ? {
        chevron: !behind,
        controls: slot.pageId,
        expanded: slot.open,
        id: appToggleId('plex'),
        onToggle: slot.press,
      }
    : null;
  const zone = behind
    ? null
    : plexZoneBody({
        card,
        fix: { onFix: account.fix, pending: account.pending },
        fresh,
        onRung: rung,
        paused: settings.paused,
        togglePause,
        url,
        zone: view.zone,
      });
  const pill = view.pill ? (
    <AppPill brand="plex" variant={view.pill.tone}>
      {view.pill.word}
    </AppPill>
  ) : null;
  const status = <PassStatus status={view.status} />;
  const page =
    slot?.open && slot.pageNode
      ? createPortal(
          <PlexPage
            account={account}
            card={card}
            settings={settings}
            togglePause={togglePause}
            url={url}
            view={view}
          />,
          slot.pageNode,
        )
      : null;
  return (
    <>
      <PassPlace id="plex">
        <Pass
          className={behind ? 'h-full' : undefined}
          colours={card.colours}
          depth={slot?.depth ?? 'front'}
        >
          <PassHead
            alone={zone === null && !behind}
            name={card.name}
            slot={pill}
            status={status}
            tile={TILE}
            toggle={toggle}
          />
          <SwapIn swapKey={view.zone ?? 'head'}>{zone}</SwapIn>
        </Pass>
      </PassPlace>
      {page}
    </>
  );
}
