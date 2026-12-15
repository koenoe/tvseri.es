'use client';

import { AnimatePresence } from 'motion/react';
import { type ReactNode, useEffect } from 'react';

import { readDisplayUsername } from '@/auth/displayUsername';
import AppTile from '@/components/brand/AppTile';
import AppCard from '@/components/connections/AppCard';
import AppHeader from '@/components/connections/AppHeader';
import { StatePill } from '@/components/connections/AppPill';
import { AppBody, AppToggle } from '@/components/connections/AppsAccordion';
import { BODY_STACK_CLASS } from '@/components/connections/layout';
import SetupSteps from '@/components/connections/SetupSteps';
import FoldPresence from '@/components/motion/FoldPresence';
import SwapIn from '@/components/motion/SwapIn';
import {
  appSurface,
  isLive as isLiveState,
  plexLook,
} from '@/lib/connections/appState';
import { plexCardPill } from '@/lib/connections/cardPill';
import type { PlexPanelStatus } from '@/lib/connections/plexCard';
import { plexSteps } from '@/lib/connections/plexCopy';
import { persistPlexHint } from '@/lib/connections/plexHint';
import { plexStateFrom } from '@/lib/connections/plexState';
import CreatePlexUrl from './CreatePlexUrl';
import PlexAccountActions from './PlexAccountActions';
import PlexOptions from './PlexOptions';
import PlexStatusLine from './PlexStatusLine';
import UrlField from './UrlField';
import usePlexSettings from './usePlexSettings';
import usePlexUrl from './usePlexUrl';

/**
 * The first scrobble folds the live activity in as the waiting steps fold
 * out. Each fold takes the body's 16px gap back and draws it itself
 * (`pt-4`). The activity is two
 * parts (the panel and its list), spaced as the body spaces them.
 */
const PART_FOLD = '-mt-4';
const PART_GAP = 'pt-4';
const ACTIVITY_GAP = 'flex flex-col gap-4 pt-4';

/** Before there is a URL; once there is one and Plex hasn't sent a play */
const SETUP_LINES = plexSteps(false);
const WAIT_LINES = plexSteps(true);

/**
 * The server hands over the status and the Last scrobble card (never the token:
 * Show and Copy fetch it); this owns what changes on a tap.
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
  // The card's colour, pill and placeholder: a pause before anything
  // arrived looks like waiting (the status line still says Paused)
  const look = plexLook(state, lastReceivedAt !== null);
  const isLive = isLiveState(look);
  const surface = appSurface(look);
  const stage = state === 'none' ? 'setup' : 'connected';

  // The next hard load's placeholder takes this shape; it's a browser
  // store, so an effect writes it
  useEffect(() => {
    persistPlexHint(readDisplayUsername(document.cookie), look);
  }, [look]);

  // Connected while live, Needs you for a refused URL; how it connects
  // (Plex Pass) is said once, in the group's heading
  const pills = <StatePill brand="plex" pill={plexCardPill(look)} />;
  const status = (
    <PlexStatusLine lastReceivedAt={lastReceivedAt} state={state} />
  );

  return (
    <AppCard brand="plex" surface={surface}>
      <AppHeader
        name="Plex"
        pills={pills}
        status={status}
        tile={<AppTile app="plex" />}
      >
        <AppToggle app="plex" name="Plex" />
      </AppHeader>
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
                  <FoldPresence className={PART_FOLD} key="activity">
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
                  <FoldPresence className={PART_FOLD} key="steps">
                    <div className={PART_GAP}>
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
    </AppCard>
  );
}
