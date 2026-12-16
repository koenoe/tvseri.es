'use client';

import type { ConnectionService, WatchProvider } from '@tvseri.es/schemas';
import { connectionServiceOf } from '@tvseri.es/utils';
import { useMemo, useState } from 'react';

import AppGroup from '@/components/connections/AppGroup';
import { AppsAccordion } from '@/components/connections/AppsAccordion';
import ExtensionStatusLine from '@/components/connections/ExtensionStatusLine';
import ServicePanel from '@/components/connections/ServicePanel';
import { HowItWorksDialog } from '@/components/extension/HowItWorks';
import { HIT_Y } from '@/components/ui/button/hitArea';
import ExpandButton, {
  type ExpandLayout,
} from '@/components/ui/fold/ExpandButton';
import { CONNECTIONS_COPY } from '@/lib/connections/copy';
import type { ServiceCardStatus } from '@/lib/connections/serviceCard';
import { serviceOrder } from '@/lib/connections/serviceOrder';
import { fill, WELCOME_COPY } from '@/lib/welcome/copy';

import type { WelcomeConnections } from '../../_lib/types';
import useConnections from '../../_lib/useConnections';
import { useViewportFit } from '../../_lib/useViewportFit';
import { RailSection } from '../ProfileRail';
import { historyFitCount, historySlotClass } from '../viewportFit';
import { HISTORY_GROUPS, HISTORY_MORE } from './HistoryGhost';
import WelcomePlex from './WelcomePlex';

const MORE_LAYOUT: ExpandLayout = {
  button: `${HIT_Y[4]} relative mx-auto inline-flex h-9 cursor-pointer select-none items-center gap-1.5 rounded-full bg-white/8 px-4 text-body-sm font-medium text-white/80 transition-[background-color,color,scale] duration-150 ease-out hover:bg-white/14 hover:text-white active:scale-96`,
  chevron: 13,
};

const EXTENSION_NOTE = <ExtensionStatusLine browser="supported" />;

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

type Props = Readonly<{
  connections: WelcomeConnections | Promise<WelcomeConnections>;
  picked: ReadonlyArray<WatchProvider>;
  /** Services shown before More (`welcome.history.shown`) */
  shown: number;
}>;

/**
 * Desktop Chromium body for Step 5 (lazy-loaded so phones and non-Chromium
 * browsers never download the streaming-services extension bundle). Unwraps
 * the streamed connections promise via `use()` and mirrors Settings →
 * Connected apps 1:1 with Streaming services and Media server (Plex).
 */
export default function HistoryChromiumPanel({
  connections: source,
  picked,
  shown,
}: Props) {
  const connections = useConnections(source);
  const [expanded, setExpanded] = useState(false);

  // Settings' order without the services that sync only by hand; the
  // statuses don't rank here, so no card moves while the step is open
  const all = useMemo(
    () => serviceOrder({}, picked, { manual: false }).order,
    [picked],
  );
  const fit = useViewportFit((width, height) =>
    historyFitCount(height, width, shown),
  );
  const more = all.slice(Math.min(fit, all.length));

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

  return (
    <>
      <AppsAccordion needsYou={needsYou}>
        <div className={HISTORY_GROUPS} data-slot="welcome-history">
          <AppGroup
            note={EXTENSION_NOTE}
            title={CONNECTIONS_COPY.groups.streaming}
          >
            {all.map((service, index) => {
              const entry = connections.services[service];
              // the fit's own CSS, so frame 0 is the ghost's count; kept
              // mounted past it (an open card keeps its state)
              const slotClass = expanded
                ? undefined
                : historySlotClass(index, shown);
              const status = entry?.status ?? IDLE_STATUS;
              const syncNow = entry?.syncNow ?? false;
              return (
                <div
                  className={slotClass}
                  data-slot="welcome-service"
                  key={service}
                >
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
              <div className={HISTORY_MORE}>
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
          <WelcomePlex connections={connections} />
        </div>
      </AppsAccordion>
      <RailSection heading={broughtInHeading} tiles={connections.broughtIn} />
      <HowItWorksDialog />
    </>
  );
}
