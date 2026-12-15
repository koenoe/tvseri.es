'use client';

import type { AppWelcome, WatchProvider } from '@tvseri.es/schemas';
import { Suspense, use, useEffect, useMemo, useState } from 'react';

import { APP_CARD_CLASS } from '@/components/connections/AppCard';
import AppGroup from '@/components/connections/AppGroup';
import { AppsAccordion } from '@/components/connections/AppsAccordion';
import {
  APP_TOGGLE_CLASS,
  GROUP_NOTE_CLASS,
} from '@/components/connections/layout';
import PlexNote from '@/components/connections/PlexNote';
import PlexPanel from '@/components/connections/PlexPanel';
import ButtonLink from '@/components/ui/button/ButtonLink';
import CopyButton from '@/components/ui/button/CopyButton';
import { HIT_Y } from '@/components/ui/button/hitArea';
import { CARD_PAD, CARD_SURFACE } from '@/components/ui/card/cardStyles';
import { PULSE } from '@/components/ui/ghost/ghosts';
import { externalGlyph, laptopGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import { GHOST_FILL, GHOST_FILL_OVER } from '@/components/ui/row/RowGhosts';
import cn from '@/lib/cn';
import { createLoader } from '@/lib/lazy/createLoader';
import { useLoader } from '@/lib/lazy/useLoader';
import { fill, WELCOME_COPY } from '@/lib/welcome/copy';

import type { WelcomeDevice } from '../../_data/loadWelcome';
import { useTiles } from '../../_lib/TilesContext';
import type { WelcomeConnections } from '../../_lib/types';
import { SETTINGS_COLUMN } from '../layout';
import ProfileRail, { type RailTile } from '../ProfileRail';
import StepHead from '../StepHead';
import {
  HISTORY_MORE_CLASS,
  HISTORY_SLOT_INDICES,
  historySlotClass,
} from '../viewportFit';
import WelcomeScroll from '../WelcomeScroll';

const chromiumPanelLoader = createLoader(() =>
  import('./HistoryChromiumPanel').then((module) => module.default),
);

const COMPUTER_CARD_CLASS = cn(
  CARD_SURFACE,
  CARD_PAD,
  'flex flex-col items-start gap-5 md:p-7',
);
const BAR = cn('block rounded-4', GHOST_FILL);
const BAR_OVER = cn('block rounded-4', GHOST_FILL_OVER);
const PLEX_NOTE = <PlexNote />;
const DISMISS_CLASS = `${HIT_Y[12]} relative cursor-pointer text-caption text-white/60 underline decoration-white/25 underline-offset-3 transition-colors hover:text-white disabled:pointer-events-none disabled:opacity-50`;

function isPromise(
  value: WelcomeConnections | Promise<WelcomeConnections>,
): value is Promise<WelcomeConnections> {
  return 'then' in value;
}

function CardGhost({ className }: Readonly<{ className?: string }>) {
  const cardClass = cn(APP_CARD_CLASS, GHOST_FILL, className);
  return (
    <div className={cardClass}>
      <div className="grid grid-cols-[48px_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 p-6 md:flex md:gap-4">
        <span className={`size-12 shrink-0 rounded-12 ${GHOST_FILL_OVER}`} />
        <span className="flex min-w-0 flex-col gap-2 max-md:col-span-2">
          <span className={cn(BAR_OVER, 'h-5 w-28')} />
          <span className="flex items-center gap-2">
            <span
              className={`size-2 shrink-0 rounded-full ${GHOST_FILL_OVER}`}
            />
            <span className={cn(BAR_OVER, 'h-3.5 w-24')} />
          </span>
        </span>
        <span
          className={cn(
            'ml-auto block w-20 rounded-full max-md:ml-0',
            APP_TOGGLE_CLASS,
            GHOST_FILL_OVER,
          )}
        />
      </div>
    </div>
  );
}

function GroupHeadGhost({
  noteWidth,
  titleWidth,
}: Readonly<{ noteWidth: string; titleWidth: string }>) {
  return (
    <div className="flex min-h-6 items-center justify-between gap-x-4 gap-y-1 max-md:flex-col max-md:items-start">
      <span className="flex items-center gap-3">
        <span className={`size-2 shrink-0 rounded-full ${GHOST_FILL}`} />
        <span className={cn(BAR, 'h-4', titleWidth)} />
      </span>
      <div className={GROUP_NOTE_CLASS}>
        <span className={cn(BAR, 'size-3.5 shrink-0')} />
        <span className={cn(BAR, 'h-3.5 max-w-full', noteWidth)} />
      </div>
    </div>
  );
}

function PlexGroupGhost() {
  return (
    <div
      className={cn('flex flex-col gap-4 border-t border-white/8 pt-8', PULSE)}
    >
      <GroupHeadGhost noteWidth="w-28" titleWidth="w-28" />
      <CardGhost />
    </div>
  );
}

function HistoryCardsGhost() {
  const moreClass = cn('flex justify-center pt-1', HISTORY_MORE_CLASS);
  return (
    <div aria-hidden="true" className={cn('flex flex-col gap-8', PULSE)}>
      <div className="flex flex-col gap-4">
        <GroupHeadGhost noteWidth="w-56" titleWidth="w-36" />
        <div className="flex flex-col gap-4">
          {HISTORY_SLOT_INDICES.map((key) => (
            <CardGhost className={historySlotClass(key)} key={key} />
          ))}
          <div className={moreClass}>
            <span className={`block h-9 w-36 rounded-full ${GHOST_FILL}`} />
          </div>
        </div>
      </div>
      <div className="flex flex-col gap-4 border-t border-white/8 pt-8">
        <GroupHeadGhost noteWidth="w-28" titleWidth="w-28" />
        <CardGhost />
      </div>
    </div>
  );
}

function PlexSection({
  connections: source,
  onConnectedCount,
}: Readonly<{
  connections: WelcomeConnections | Promise<WelcomeConnections>;
  onConnectedCount: (count: number) => void;
}>) {
  const connections = isPromise(source) ? use(source) : source;
  const connected = connections.plex?.connected ? 1 : 0;

  useEffect(() => {
    onConnectedCount(connected);
  }, [connected, onConnectedCount]);

  if (!connections.plex) {
    return null;
  }
  return (
    <div className="border-t border-white/8 pt-8">
      <AppGroup note={PLEX_NOTE} title="Media server">
        <PlexPanel
          {...connections.plex}
          prefix={connections.plexPrefix}
          scrobbles={null}
        />
      </AppGroup>
    </div>
  );
}

function ComputerCard({
  device,
  path,
}: Readonly<{ device: WelcomeDevice; path: string }>) {
  const computer = WELCOME_COPY.history.computer;
  const browser =
    device === 'phone' ? computer.browserPhone : computer.browserAny;
  const computerBody = fill(computer.body, { browser });
  const linkUrl = `https://www.tvseri.es${path}`;
  return (
    <div className={COMPUTER_CARD_CLASS}>
      <div className="flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-12 bg-white/8 text-white/80">
          <Icon glyph={laptopGlyph} size={20} />
        </span>
        <h2 className="text-title-3 text-white">{computer.title}</h2>
      </div>
      <p className="text-body-sm text-white/80">{computerBody}</p>
      <p className="text-caption text-white/60">{computer.waits}</p>
      <div className="flex flex-wrap items-center gap-2.5 pt-1">
        <CopyButton copied={computer.copied} text={linkUrl}>
          {computer.copy}
        </CopyButton>
        <ButtonLink href={path} icon={externalGlyph} size="md" variant="quiet">
          Connected apps
        </ButtonLink>
      </div>
    </div>
  );
}

function RailSection({
  heading,
  tiles,
}: Readonly<{ heading: string; tiles: ReadonlyArray<RailTile> }>) {
  if (tiles.length === 0) {
    return null;
  }
  return (
    <section className="flex flex-col gap-4 pt-4">
      <h2 className="text-overline text-white/60 tabular-nums uppercase">
        {heading}
      </h2>
      <ProfileRail tiles={tiles} />
    </section>
  );
}

type Props = Readonly<{
  connectedCount: number;
  connections: WelcomeConnections | Promise<WelcomeConnections>;
  device: WelcomeDevice;
  onConnectedCount: (count: number) => void;
  onFinishWithoutConnecting: () => Promise<void>;
  picked: ReadonlyArray<WatchProvider>;
  welcome: AppWelcome;
}>;

/**
 * Step 5 (Bring in the rest): mirrors Settings → Connected apps with separate
 * Streaming services and Media server (Plex) sections. On desktop Chromium,
 * lazy-loads inline ServicePanel cards alongside Plex; on phones and other
 * browsers, explains how to connect streaming services on a computer while
 * still offering Plex right here.
 */
export default function HistoryStep({
  connectedCount,
  connections,
  device,
  onConnectedCount,
  onFinishWithoutConnecting,
  picked,
  welcome,
}: Props) {
  const isChromium = device === 'chromium';
  const [HistoryChromiumPanel] = useLoader(chromiumPanelLoader, isChromium);
  const [dismissing, setDismissing] = useState(false);
  const { known, states } = useTiles();
  const pickedTiles = useMemo<ReadonlyArray<RailTile>>(() => {
    const list: RailTile[] = [];
    for (const tile of known.values()) {
      if (states.get(tile.seriesId) ?? tile.state) {
        list.push(tile);
      }
    }
    return list;
  }, [known, states]);

  const body = isChromium
    ? WELCOME_COPY.history.body
    : WELCOME_COPY.history.laterBody;
  const onProfileHeading = fill(WELCOME_COPY.history.onProfile, {
    n: pickedTiles.length,
  });

  const handleDismiss = () => {
    setDismissing(true);
    void onFinishWithoutConnecting().finally(() => setDismissing(false));
  };

  return (
    <div className="relative h-full">
      <WelcomeScroll>
        <main className={SETTINGS_COLUMN}>
          <StepHead body={body} title={welcome.history.title} />
          {isChromium ? (
            HistoryChromiumPanel ? (
              <Suspense fallback={<HistoryCardsGhost />}>
                <HistoryChromiumPanel
                  connections={connections}
                  onConnectedCount={onConnectedCount}
                  picked={picked}
                />
              </Suspense>
            ) : (
              <HistoryCardsGhost />
            )
          ) : (
            <>
              <AppsAccordion needsYou="">
                <div className="flex flex-col gap-8">
                  <AppGroup note={null} title="Streaming services">
                    <ComputerCard
                      device={device}
                      path={welcome.history.link.path}
                    />
                  </AppGroup>
                  <Suspense fallback={<PlexGroupGhost />}>
                    <PlexSection
                      connections={connections}
                      onConnectedCount={onConnectedCount}
                    />
                  </Suspense>
                </div>
              </AppsAccordion>
              <RailSection heading={onProfileHeading} tiles={pickedTiles} />
            </>
          )}
          {connectedCount === 0 ? (
            <div className="flex justify-center pt-2">
              <button
                className={DISMISS_CLASS}
                disabled={dismissing}
                onClick={handleDismiss}
                type="button"
              >
                {WELCOME_COPY.actions.finishWithoutConnecting}
              </button>
            </div>
          ) : null}
        </main>
      </WelcomeScroll>
    </div>
  );
}
