'use client';

import type { ConnectionService, WatchProvider } from '@tvseri.es/schemas';
import { connectionServiceOf } from '@tvseri.es/utils';
import { use, useEffect, useMemo, useState } from 'react';

import AppGroup from '@/components/connections/AppGroup';
import { AppsAccordion } from '@/components/connections/AppsAccordion';
import ExtensionStatusLine from '@/components/connections/ExtensionStatusLine';
import PlexNote from '@/components/connections/PlexNote';
import PlexPanel from '@/components/connections/PlexPanel';
import ServicePanel from '@/components/connections/ServicePanel';
import { HowItWorksDialog } from '@/components/extension/HowItWorks';
import { HIT_Y } from '@/components/ui/button/hitArea';
import ExpandButton, {
  type ExpandLayout,
} from '@/components/ui/fold/ExpandButton';
import cn from '@/lib/cn';
import type { ServiceCardStatus } from '@/lib/connections/serviceCard';
import { serviceOrder } from '@/lib/connections/serviceOrder';
import { fill, WELCOME_COPY } from '@/lib/welcome/copy';

import type { WelcomeConnections } from '../../_lib/types';
import { useViewportFit } from '../../_lib/useViewportFit';
import ProfileRail, { type RailTile } from '../ProfileRail';
import {
  HISTORY_MORE_CLASS,
  historyFitCount,
  historySlotClass,
} from '../viewportFit';

const MORE_LAYOUT: ExpandLayout = {
  button: `${HIT_Y[4]} relative mx-auto inline-flex h-9 cursor-pointer select-none items-center gap-1.5 rounded-full bg-white/8 px-4 text-body-sm font-medium text-white/80 transition-[background-color,color,scale] duration-150 ease-out hover:bg-white/14 hover:text-white active:scale-96`,
  chevron: 13,
};

const EXTENSION_NOTE = <ExtensionStatusLine browser="supported" />;
const PLEX_NOTE = <PlexNote />;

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

function isPromise(
  value: WelcomeConnections | Promise<WelcomeConnections>,
): value is Promise<WelcomeConnections> {
  return 'then' in value;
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
  connections: WelcomeConnections | Promise<WelcomeConnections>;
  onConnectedCount: (count: number) => void;
  picked: ReadonlyArray<WatchProvider>;
}>;

/**
 * Desktop Chromium body for Step 5 (lazy-loaded so phones and non-Chromium
 * browsers never download the streaming-services extension bundle). Unwraps
 * the streamed connections promise via `use()` and mirrors Settings →
 * Connected apps 1:1 with Streaming services and Media server (Plex).
 */
export default function HistoryChromiumPanel({
  connections: source,
  onConnectedCount,
  picked,
}: Props) {
  const connections = isPromise(source) ? use(source) : source;
  const [expanded, setExpanded] = useState(false);

  const connectedCount = useMemo(() => {
    const serviceCount = Object.values(connections.services).filter(
      (entry) => entry?.status.connected,
    ).length;
    return serviceCount + (connections.plex?.connected ? 1 : 0);
  }, [connections.plex?.connected, connections.services]);

  useEffect(() => {
    onConnectedCount(connectedCount);
  }, [connectedCount, onConnectedCount]);

  // Settings' order without the services that sync only by hand; the
  // statuses don't rank here, so no card moves while the step is open
  const all = useMemo(
    () => serviceOrder({}, picked, { manual: false }).order,
    [picked],
  );
  const fitCount = useViewportFit((_, height) =>
    historyFitCount(height, all.length),
  );
  const more = all.slice(fitCount);

  const unconnectable = useMemo(
    () =>
      picked
        .filter((provider) => connectionServiceOf(provider) === null)
        .map((provider) => provider.name),
    [picked],
  );

  // Auto-open a service that just paired and is waiting for its first sync
  const needsYou: ConnectionService | '' =
    all.find((service) => {
      const entry = connections.services[service];
      return (
        entry?.status.connected &&
        entry.status.lastSyncedAt === null &&
        entry.status.sync === null
      );
    }) ?? '';

  const moreLabel = fill(WELCOME_COPY.history.more, { n: more.length });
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
  const moreWrapClass = cn(
    'flex justify-center pt-1',
    !expanded && HISTORY_MORE_CLASS,
  );

  return (
    <>
      <AppsAccordion needsYou={needsYou}>
        <div className="flex flex-col gap-8">
          <AppGroup note={EXTENSION_NOTE} title="Streaming services">
            {all.map((service, index) => {
              const entry = connections.services[service];
              const slotClass = expanded ? undefined : historySlotClass(index);
              const status = entry?.status ?? IDLE_STATUS;
              const syncNow = entry?.syncNow ?? false;
              return (
                <div className={slotClass} key={service}>
                  <ServicePanel
                    browser="supported"
                    service={service}
                    status={status}
                    syncNow={syncNow}
                  />
                </div>
              );
            })}
            {unconnectableNote ? (
              <p className="text-meta text-white/60">{unconnectableNote}</p>
            ) : null}
            {more.length > 0 ? (
              <div className={moreWrapClass}>
                <ExpandButton
                  label={moreLabel}
                  layout={MORE_LAYOUT}
                  onClick={toggleMore}
                  open={expanded}
                  openLabel={WELCOME_COPY.history.fewer}
                />
              </div>
            ) : null}
          </AppGroup>
          {connections.plex ? (
            <div className="border-t border-white/8 pt-8">
              <AppGroup note={PLEX_NOTE} title="Media server">
                <PlexPanel
                  {...connections.plex}
                  prefix={connections.plexPrefix}
                  scrobbles={null}
                />
              </AppGroup>
            </div>
          ) : null}
        </div>
      </AppsAccordion>
      <RailSection heading={broughtInHeading} tiles={connections.broughtIn} />
      <HowItWorksDialog />
    </>
  );
}
