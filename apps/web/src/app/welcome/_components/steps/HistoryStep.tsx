'use client';

import type {
  AppWelcome,
  ConnectionService,
  WatchProvider,
} from '@tvseri.es/schemas';
import { connectionServiceOf } from '@tvseri.es/utils';
import { useMemo, useState } from 'react';

import { AppsAccordion } from '@/components/connections/AppsAccordion';
import ExtensionStatusLine from '@/components/connections/ExtensionStatusLine';
import ServicePanel from '@/components/connections/ServicePanel';
import { HowItWorksDialog } from '@/components/extension/HowItWorks';
import ButtonLink from '@/components/ui/button/ButtonLink';
import CopyButton from '@/components/ui/button/CopyButton';
import { CARD_PAD, CARD_SURFACE } from '@/components/ui/card/cardStyles';
import ExpandButton, {
  type ExpandLayout,
} from '@/components/ui/fold/ExpandButton';
import { externalGlyph, laptopGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import cn from '@/lib/cn';
import type { ServiceCardStatus } from '@/lib/connections/serviceCard';
import { fill, WELCOME_COPY } from '@/lib/welcome/copy';
import { connectOrder } from '@/lib/welcome/flow';

import type { WelcomeDevice } from '../../_data/loadWelcome';
import { useTiles } from '../../_lib/TilesContext';
import type { WelcomeConnections } from '../../_lib/types';
import { useViewportSize } from '../../_lib/useViewportSize';
import { NARROW_COLUMN, SETTINGS_COLUMN } from '../layout';
import ProfileRail, { type RailTile } from '../ProfileRail';
import StepHead from '../StepHead';
import {
  HISTORY_MORE_CLASS,
  historyFitCount,
  historySlotClass,
} from '../viewportFit';
import WelcomeScroll from '../WelcomeScroll';

const MORE_LAYOUT: ExpandLayout = {
  button:
    'mx-auto inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-white/8 px-4 text-body-sm font-medium text-white/80 transition-colors hover:bg-white/14 hover:text-white',
  chevron: 13,
};

const COMPUTER_CARD_CLASS = cn(
  CARD_SURFACE,
  CARD_PAD,
  'flex flex-col items-start gap-5 md:p-7',
);

const IDLE_STATUS: ServiceCardStatus = {
  connected: false,
  lastSyncedAt: null,
  latest: null,
  profileName: null,
  resumeFrom: null,
  status: null,
  sync: null,
  total: null,
  unresolvedCount: 0,
};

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
      <p className="text-body-sm text-white/75">{computerBody}</p>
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
  connections: WelcomeConnections;
  device: WelcomeDevice;
  picked: ReadonlyArray<WatchProvider>;
  welcome: AppWelcome;
}>;

/**
 * Step 5 (Bring in the rest): on desktop Chromium, renders Connected apps'
 * live ServicePanel cards inline (picked syncable services first, at least
 * three, the rest behind "More services · n") plus the "Brought in · n" rail
 * once episodes sync; on phones and other browsers, explains how to connect
 * on a computer with a copyable link and shows picks made so far.
 */
export default function HistoryStep({
  connections,
  device,
  picked,
  welcome,
}: Props) {
  const [expanded, setExpanded] = useState(false);
  const { height } = useViewportSize();
  const { known, states } = useTiles();
  const { all, more } = useMemo(() => {
    const base = connectOrder(picked);
    const ordered = [...base.lead, ...base.more];
    const fitCount = historyFitCount(height, base.lead.length, ordered.length);
    return { all: ordered, more: ordered.slice(fitCount) };
  }, [height, picked]);
  const unconnectable = useMemo(
    () =>
      picked
        .filter((provider) => connectionServiceOf(provider) === null)
        .map((provider) => provider.name),
    [picked],
  );
  const pickedTiles = useMemo<ReadonlyArray<RailTile>>(() => {
    const list: RailTile[] = [];
    for (const tile of known.values()) {
      if (states.get(tile.seriesId) ?? tile.state) {
        list.push(tile);
      }
    }
    return list;
  }, [known, states]);
  const shown = all;
  const isChromium = device === 'chromium';

  // Auto-open a service that just paired and is waiting for its first sync
  const needsYou: ConnectionService | '' =
    shown.find((service) => {
      const entry = connections.services[service];
      return (
        entry?.status.connected &&
        entry.status.lastSyncedAt === null &&
        entry.status.sync === null
      );
    }) ?? '';

  const body = isChromium
    ? WELCOME_COPY.history.body
    : WELCOME_COPY.history.laterBody;
  const moreLabel = expanded
    ? WELCOME_COPY.history.fewer
    : fill(WELCOME_COPY.history.more, { n: more.length });
  const toggleMore = () => setExpanded((value) => !value);
  const unconnectableNote =
    unconnectable.length > 0
      ? fill(WELCOME_COPY.history.unconnectable, {
          services: unconnectable.join(', '),
        })
      : null;
  const broughtInHeading = fill(WELCOME_COPY.history.broughtIn, {
    n: connections.broughtIn.length,
  });
  const onProfileHeading = fill(WELCOME_COPY.history.onProfile, {
    n: pickedTiles.length,
  });

  return (
    <div className="relative h-full">
      <WelcomeScroll centered>
        <main className={isChromium ? SETTINGS_COLUMN : NARROW_COLUMN}>
          <StepHead body={body} title={welcome.history.title} />
          {isChromium ? (
            <>
              <div className="flex flex-col gap-5">
                <ExtensionStatusLine browser="supported" />
                <AppsAccordion needsYou={needsYou}>
                  <div className="flex flex-col gap-4">
                    {shown.map((service, index) => {
                      const entry = connections.services[service];
                      const slotClass = expanded
                        ? undefined
                        : historySlotClass(index);
                      return (
                        <div className={slotClass} key={service}>
                          <ServicePanel
                            browser="supported"
                            service={service}
                            status={entry?.status ?? IDLE_STATUS}
                            syncNow={entry?.syncNow ?? false}
                          />
                        </div>
                      );
                    })}
                  </div>
                </AppsAccordion>
                {unconnectableNote ? (
                  <p className="text-meta text-white/60">{unconnectableNote}</p>
                ) : null}
                {more.length > 0 ? (
                  <div
                    className={cn(
                      'flex justify-center pt-3',
                      !expanded && HISTORY_MORE_CLASS,
                    )}
                  >
                    <ExpandButton
                      label={moreLabel}
                      layout={MORE_LAYOUT}
                      onClick={toggleMore}
                      open={expanded}
                    />
                  </div>
                ) : null}
              </div>
              <RailSection
                heading={broughtInHeading}
                tiles={connections.broughtIn}
              />
            </>
          ) : (
            <>
              <ComputerCard device={device} path={welcome.history.link.path} />
              <RailSection heading={onProfileHeading} tiles={pickedTiles} />
            </>
          )}
        </main>
      </WelcomeScroll>
      {isChromium ? <HowItWorksDialog /> : null}
    </div>
  );
}
