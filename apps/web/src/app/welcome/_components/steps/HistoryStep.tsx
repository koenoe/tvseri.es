'use client';

import type { AppWelcome, WatchProvider } from '@tvseri.es/schemas';
import { Suspense, useMemo } from 'react';

import RowsGroup from '@/components/connections/RowsGroup';
import { CONNECTIONS_COPY } from '@/lib/connections/copy';
import { createLoader } from '@/lib/lazy/createLoader';
import { useLoader } from '@/lib/lazy/useLoader';
import { fill, WELCOME_COPY } from '@/lib/welcome/copy';

import type { WelcomeDevice } from '../../_data/loadWelcome';
import { useTiles } from '../../_lib/TilesContext';
import type { WelcomeConnections } from '../../_lib/types';
import useConnections from '../../_lib/useConnections';
import { SETTINGS_COLUMN } from '../layout';
import { RailSection, type RailTile } from '../ProfileRail';
import StepHead from '../StepHead';
import WelcomeScroll from '../WelcomeScroll';
import ComputerCard from './ComputerCard';
import HistoryGhost, { HISTORY_GROUPS, PlexGroupGhost } from './HistoryGhost';
import WelcomePlex, { WelcomePlexWallet } from './WelcomePlex';

const chromiumPanelLoader = createLoader(() =>
  import('./HistoryChromiumPanel').then((module) => module.default),
);

const HISTORY_GHOST = <HistoryGhost device="chromium" pulse />;
const PLEX_GHOST = <PlexGroupGhost pulse />;

type Source = WelcomeConnections | Promise<WelcomeConnections>;

/** Plex's row under Media server once the connections stream in */
function StreamedPlex({ connections }: Readonly<{ connections: Source }>) {
  return <WelcomePlex connections={useConnections(connections)} />;
}

/** Plex's pass above the services once linked, as on Connected apps */
function StreamedPlexPass({ connections }: Readonly<{ connections: Source }>) {
  return <WelcomePlexWallet connections={useConnections(connections)} />;
}

/** Off desktop Chromium: services on a computer, Plex here, the picks so far */
function ElsewhereBody({
  connections,
  device,
  path,
  siteUrl,
}: Readonly<{
  connections: Source;
  device: WelcomeDevice;
  path: string;
  siteUrl: string;
}>) {
  const { known, states } = useTiles();
  const pickedTiles = useMemo<ReadonlyArray<RailTile>>(
    () =>
      [...known.values()].filter((tile) =>
        Boolean(states.get(tile.seriesId) ?? tile.state),
      ),
    [known, states],
  );
  const heading = fill(WELCOME_COPY.history.onProfile, {
    n: pickedTiles.length,
  });
  return (
    <>
      <div className={HISTORY_GROUPS} data-slot="welcome-history">
        <Suspense fallback={null}>
          <StreamedPlexPass connections={connections} />
        </Suspense>
        <RowsGroup title={CONNECTIONS_COPY.groups.streaming}>
          <ComputerCard device={device} path={path} siteUrl={siteUrl} />
        </RowsGroup>
        <Suspense fallback={PLEX_GHOST}>
          <StreamedPlex connections={connections} />
        </Suspense>
      </div>
      <RailSection heading={heading} tiles={pickedTiles} />
    </>
  );
}

type Props = Readonly<{
  connections: Source;
  device: WelcomeDevice;
  picked: ReadonlyArray<WatchProvider>;
  /** The site's origin, for the link to copy (`getBaseUrl`) */
  siteUrl: string;
  welcome: AppWelcome;
}>;

/**
 * Step 5 (Bring in your history), as Settings → Connected apps: Streaming
 * services, then Media server (Plex). On desktop Chromium the services'
 * cards load here (lazily: phones never download them); elsewhere a card
 * says to connect them on a computer, and Plex still connects here.
 */
export default function HistoryStep({
  connections,
  device,
  picked,
  siteUrl,
  welcome,
}: Props) {
  const isChromium = device === 'chromium';
  const [HistoryChromiumPanel] = useLoader(chromiumPanelLoader, isChromium);
  const body = isChromium
    ? WELCOME_COPY.history.body
    : WELCOME_COPY.history.laterBody;
  let content: React.ReactNode;
  if (!isChromium) {
    content = (
      <ElsewhereBody
        connections={connections}
        device={device}
        path={WELCOME_COPY.history.computer.path}
        siteUrl={siteUrl}
      />
    );
  } else if (HistoryChromiumPanel) {
    content = (
      <Suspense fallback={HISTORY_GHOST}>
        <HistoryChromiumPanel
          connections={connections}
          picked={picked}
          shown={welcome.history.shown}
        />
      </Suspense>
    );
  } else {
    content = HISTORY_GHOST;
  }
  return (
    <div className="relative h-full">
      <WelcomeScroll>
        <main className={SETTINGS_COLUMN}>
          <StepHead body={body} title={welcome.history.title} />
          {content}
        </main>
      </WelcomeScroll>
    </div>
  );
}
