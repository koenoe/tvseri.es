'use client';

import { AnimatePresence } from 'motion/react';
import { type ReactNode, useEffect } from 'react';

import { readDisplayUsername } from '@/auth/displayUsername';
import AppTile from '@/components/brand/AppTile';
import FoldPresence from '@/components/motion/FoldPresence';
import SwapIn from '@/components/motion/SwapIn';
import { plexStateFrom } from '../../_lib/plexState';
import { isLive as isLiveState, plexLook } from '../_lib/appState';
import type { PlexPanelStatus } from '../_lib/plexCard';
import { plexSteps } from '../_lib/plexCopy';
import { persistPlexHint } from '../_lib/plexHint';
import AppRow from './AppRow';
import { AppBody, AppToggle } from './AppsAccordion';
import AppTint from './AppTint';
import CreatePlexUrl from './CreatePlexUrl';
import { BODY_STACK_CLASS, PART_FOLD_ABOVE, PART_GAP_ABOVE } from './layout';
import PlexAccountActions from './PlexAccountActions';
import PlexOptions from './PlexOptions';
import PlexStatusLine from './PlexStatusLine';
import { PlexRowTrail } from './RowTrails';
import SetupSteps from './SetupSteps';
import UrlField from './UrlField';
import usePlexSettings from './usePlexSettings';
import usePlexUrl from './usePlexUrl';

/**
 * The first scrobble folds the live activity in as the waiting steps fold
 * out. Each fold takes the body's gap back and draws it itself. The
 * activity is two parts (the panel and its list), spaced as the body
 * spaces them.
 */
const ACTIVITY_GAP = `${BODY_STACK_CLASS} ${PART_GAP_ABOVE}`;

const TILE = <AppTile app="plex" />;

/** Before there is a URL; once there is one and Plex hasn't sent a play */
const SETUP_LINES = plexSteps(false);
const WAIT_LINES = plexSteps(true);

/**
 * The Plex row and body, the client half. The server hands over the status and the
 * Last scrobble card (never the token: Show and Copy fetch it); this owns
 * what changes on a tap.
 */
export default function PlexPanel({
  account,
  connected,
  hasUrl,
  lastReceivedAt,
  onlyAccountId,
  paused,
  prefix,
  scrobbles,
  urlWorks,
  weekMarks,
}: PlexPanelStatus &
  Readonly<{
    /** The URL up to the token */
    prefix: string;
    /** The Last scrobble card with its week, and the list under it (server-rendered) */
    scrobbles: ReactNode;
  }>) {
  const settings = usePlexSettings({ onlyAccountId, paused });
  const url = usePlexUrl();
  const state = plexStateFrom(
    connected,
    settings.paused,
    lastReceivedAt !== null,
    urlWorks,
  );
  // The row's colour and placeholder: a pause before anything arrived
  // looks like waiting (the status line still says Paused)
  const look = plexLook(state, lastReceivedAt !== null);
  const isLive = isLiveState(look);
  const stage = state === 'none' ? 'setup' : 'connected';

  // The next hard load's placeholder takes this shape; it's a browser
  // store, so an effect writes it
  useEffect(() => {
    persistPlexHint(readDisplayUsername(document.cookie), look);
  }, [look]);

  const status = (
    <PlexStatusLine lastReceivedAt={lastReceivedAt} state={state} />
  );

  const trail = <PlexRowTrail state={state} weekMarks={weekMarks} />;

  return (
    <>
      <AppTint app="plex" live={isLive} />
      <AppRow name="Plex" status={status} tile={TILE} trail={trail}>
        <AppToggle app="plex" name="Plex" />
      </AppRow>
      <AppBody app="plex">
        {/* Setting up and connected replace each other in place, as a
            streaming service's stages do */}
        <SwapIn className={BODY_STACK_CLASS} swapKey={stage}>
          {stage === 'setup' ? (
            <>
              <SetupSteps lines={SETUP_LINES} />
              <CreatePlexUrl />
            </>
          ) : (
            <>
              <AnimatePresence initial={false}>
                {isLive && scrobbles ? (
                  <FoldPresence className={PART_FOLD_ABOVE} key="activity">
                    <div className={ACTIVITY_GAP}>{scrobbles}</div>
                  </FoldPresence>
                ) : null}
              </AnimatePresence>
              {hasUrl ? (
                <UrlField
                  connected={isLive}
                  onCopy={url.copy}
                  onToggle={url.toggle}
                  pending={url.pending}
                  prefix={prefix}
                  url={url.shown}
                />
              ) : null}
              <AnimatePresence initial={false}>
                {look === 'wait' || look === 'broken' ? (
                  <FoldPresence className={PART_FOLD_ABOVE} key="steps">
                    <div className={PART_GAP_ABOVE}>
                      <SetupSteps lines={WAIT_LINES} />
                    </div>
                  </FoldPresence>
                ) : null}
              </AnimatePresence>
              <PlexOptions
                account={account}
                connected={isLive}
                onlyAccountId={settings.onlyAccountId}
                paused={settings.paused}
                setOnlyAccountId={settings.setOnlyAccountId}
                setPaused={settings.setPaused}
              />
              <PlexAccountActions
                onDisconnected={url.forget}
                onRegenerated={url.showFresh}
              />
            </>
          )}
        </SwapIn>
      </AppBody>
    </>
  );
}
