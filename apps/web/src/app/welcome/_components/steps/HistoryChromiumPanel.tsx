'use client';

import type { ConnectionService, WatchProvider } from '@tvseri.es/schemas';
import { useMemo, useState } from 'react';

import ExtensionStatusLine from '@/components/connections/ExtensionStatusLine';
import PlexPass from '@/components/connections/pass/PlexPass';
import ServicePass from '@/components/connections/pass/ServicePass';
import StillWallet from '@/components/connections/pass/StillWallet';
import RowsGroup from '@/components/connections/RowsGroup';
import { SERVICE_ROWS } from '@/components/connections/serviceRows';
import { HowItWorksDialog } from '@/components/extension/HowItWorks';
import { HIT_Y } from '@/components/ui/button/hitArea';
import ExpandButton, {
  type ExpandLayout,
} from '@/components/ui/fold/ExpandButton';
import { CONNECTIONS_COPY } from '@/lib/connections/copy';
import { serviceOrder } from '@/lib/connections/serviceOrder';
import { walletOrder } from '@/lib/connections/walletOrder';
import { fill, WELCOME_COPY } from '@/lib/welcome/copy';
import { unconnectableLine } from '@/lib/welcome/unconnectable';

import type { WelcomeConnection, WelcomeConnections } from '../../_lib/types';
import useConnections from '../../_lib/useConnections';
import { useViewportFit } from '../../_lib/useViewportFit';
import { RailSection } from '../ProfileRail';
import { historyFitCount, historySlotClass } from '../viewportFit';
import { HISTORY_GROUPS, HISTORY_MORE, HISTORY_ROWS } from './HistoryGhost';
import WelcomePlex, { linkedPlexOf } from './WelcomePlex';

const MORE_LAYOUT: ExpandLayout = {
  button: `${HIT_Y[4]} relative mx-auto inline-flex h-9 cursor-pointer select-none items-center gap-1.5 rounded-full bg-white/8 px-4 text-body-sm font-medium text-white/80 transition-[background-color,color,scale] duration-150 ease-out hover:bg-white/14 hover:text-white active:scale-96`,
  chevron: 13,
};

/** Above the passes and the list (`passes-spec` w5), not on the heading's row */
const EXTENSION_LINE = <ExtensionStatusLine browser="supported" />;

/** A service as Connected apps draws it: its pass once linked, else its row. None opens here */
function WelcomePass({ entry }: Readonly<{ entry: WelcomeConnection }>) {
  const status = entry.status?.connected ? entry.status : null;
  return <ServicePass browser="supported" card={entry.card} status={status} />;
}

type Props = Readonly<{
  connections: WelcomeConnections | Promise<WelcomeConnections>;
  picked: ReadonlyArray<WatchProvider>;
  /** Services shown before More (`welcome.history.shown`) */
  shown: number;
}>;

/**
 * Desktop Chromium body for Step 5 (lazy-loaded so phones and non-Chromium
 * browsers never download the streaming-services extension bundle). Unwraps
 * the streamed connections promise via `use()` and draws the services as
 * Connected apps does (`ServicePass`): the linked ones as passes above the
 * list, laid across the column, Plex's among them once linked, the rest
 * as rows in it (the viewport's fit and More), then Media server (Plex's
 * row). A still wallet: no pass opens, so none has a page.
 */
export default function HistoryChromiumPanel({
  connections: source,
  picked,
  shown,
}: Props) {
  const connections = useConnections(source);
  const [expanded, setExpanded] = useState(false);

  // Settings' order; a link (a refresh) moves a service from the list to the
  // passes above it. One that syncs only by hand is there once linked
  const all = useMemo(() => serviceOrder({}, picked).order, [picked]);
  const statuses = useMemo(
    () =>
      Object.fromEntries(
        all.map((service) => [
          service,
          connections.services[service]?.status ?? null,
        ]),
      ),
    [all, connections.services],
  );
  // Settings' stack, in the order they were connected (`walletOrder`), Plex's
  // pass among them once linked
  const plex = linkedPlexOf(connections);
  const wallet = walletOrder(all, statuses, plex);
  const entryOf = (service: ConnectionService) =>
    connections.services[service] ?? null;
  const passes = wallet.ids.flatMap((id) => {
    if (id === 'plex') {
      return plex
        ? [
            <PlexPass
              card={plex.card}
              key={id}
              lastReceivedAt={plex.lastReceivedAt}
            />,
          ]
        : [];
    }
    const entry = entryOf(id);
    return entry ? [<WelcomePass entry={entry} key={entry.card.id} />] : [];
  });
  const rows = wallet.rows.flatMap((service) => {
    const entry = entryOf(service);
    return entry ? [entry] : [];
  });
  const fit = useViewportFit((width, height) =>
    historyFitCount(height, width, shown),
  );
  const more = rows.slice(Math.min(fit, rows.length));

  const unconnectableNote = useMemo(() => unconnectableLine(picked), [picked]);

  const note = unconnectableNote ? (
    <p className="text-meta text-white/60">{unconnectableNote}</p>
  ) : null;

  const moreLabel = fill(WELCOME_COPY.history.more, { n: more.length });
  const toggleMore = () => setExpanded((value) => !value);
  const broughtInHeading = fill(WELCOME_COPY.history.broughtIn, {
    n: connections.broughtIn.length,
  });

  return (
    <>
      <div className={HISTORY_GROUPS} data-slot="welcome-history">
        {EXTENSION_LINE}
        {passes.length > 0 ? (
          <StillWallet ids={wallet.ids}>{passes}</StillWallet>
        ) : null}
        {rows.length === 0 ? (
          note
        ) : (
          <RowsGroup title={CONNECTIONS_COPY.groups.streaming}>
            <div className={HISTORY_ROWS}>
              <div className={SERVICE_ROWS}>
                {rows.map((entry, index) => {
                  // the fit's own CSS, so frame 0 is the ghost's count; kept
                  // mounted past it (a code out keeps its state)
                  const slotClass = expanded
                    ? undefined
                    : historySlotClass(index, shown);
                  return (
                    <div
                      className={slotClass}
                      data-slot="welcome-service"
                      key={entry.card.id}
                    >
                      <WelcomePass entry={entry} />
                    </div>
                  );
                })}
              </div>
              {note}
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
            </div>
          </RowsGroup>
        )}
        <WelcomePlex connections={connections} />
      </div>
      <RailSection heading={broughtInHeading} tiles={connections.broughtIn} />
      {/* For a connect step's button; How it works has no row here */}
      <HowItWorksDialog />
    </>
  );
}
