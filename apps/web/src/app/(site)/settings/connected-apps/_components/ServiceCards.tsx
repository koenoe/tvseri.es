import 'server-only';

import type { ConnectionService } from '@tvseri.es/schemas';
import type { ReactNode } from 'react';

import HowItWorksRow from '@/components/connections/pass/HowItWorksRow';
import PassesHint from '@/components/connections/pass/PassesHint';
import Wallet from '@/components/connections/pass/Wallet';
import RowsGroup from '@/components/connections/RowsGroup';
import { SERVICE_ROWS } from '@/components/connections/serviceRows';
import StreamedSlot from '@/components/ui/StreamedSlot';
import { CONNECTIONS_COPY } from '@/lib/connections/copy';
import { loadPlexStatus } from '@/lib/connections/loadPlex';
import { loadConnectionStatuses } from '@/lib/connections/loadStatuses';
import { serviceOrder } from '@/lib/connections/serviceOrder';
import type { AppBrand } from '@/lib/connections/services';
import { walletOrder } from '@/lib/connections/walletOrder';
import { getSettingsSession, getSettingsViewer } from '../../_data/session';
import AppErrorBoundary from './AppError';
import FailedApps from './FailedApps';
import PlexCard from './PlexCard';
import ServiceCard from './ServiceCard';
import ServiceSkeleton from './ServiceSkeleton';

/** The rows' words: the list's title, beside a wallet or alone */
const MORE = 'More you can connect';

/** Each service streams on its own, its skeleton holding its place */
const row = (service: ConnectionService) => {
  const skeleton = <ServiceSkeleton pass={false} service={service} />;
  return (
    <AppErrorBoundary app={service} key={service} pass={false}>
      <StreamedSlot fallback={skeleton} name={service}>
        <ServiceCard service={service} />
      </StreamedSlot>
    </AppErrorBoundary>
  );
};

const cardOf = (id: AppBrand) =>
  id === 'plex' ? PlexCard() : ServiceCard({ service: id });

/**
 * A pass streams on its own too, its head's ghost holding its place; one
 * already read (`ready`) is there with the stack, in the same tree, so a
 * pass that stops being the last one keeps its place and state
 */
const pass = (ready: ReadonlyMap<AppBrand, ReactNode>) => (id: AppBrand) => {
  const ghost = <ServiceSkeleton pass service={id} />;
  const card = id === 'plex' ? <PlexCard /> : <ServiceCard service={id} />;
  return (
    <AppErrorBoundary app={id} key={id} pass>
      <StreamedSlot fallback={ghost} name={`${id}-pass`}>
        {ready.get(id) ?? card}
      </StreamedSlot>
    </AppErrorBoundary>
  );
};

/** A pass read ahead of the stack; one that fails says so in its own place */
const readAhead = async (id: AppBrand) => {
  try {
    return [[id, await cardOf(id)] as const];
  } catch {
    return [];
  }
};

/**
 * The passes in the order they were connected, How it works at the stack's
 * end, then the rest as rows: the statuses read once for the page (the same
 * reads each card makes, shared per request) and the member's list, so the
 * order is known before any card is drawn. The last pass, whose face shows,
 * and the one a link opens are read with them, so neither grows in.
 */
export default async function ServiceCards({
  asked,
}: Readonly<{
  /** The pass a link opens on arrival (`?app=`) */
  asked: Promise<AppBrand | null>;
}>) {
  // Side by side: the statuses need only the token, not the account read.
  // Plex's is read once per request (its own card and Media server read it
  // too)
  const token = getSettingsViewer().then(({ accessToken }) => accessToken);
  const [{ user }, statuses, plex, link] = await Promise.all([
    getSettingsSession(),
    token.then(loadConnectionStatuses),
    token.then(loadPlexStatus),
    asked,
  ]);
  const { order } = serviceOrder(statuses, user.watchProviders ?? []);
  const { ids, rows: unlinked } = walletOrder(
    order,
    statuses,
    plex?.connected ? plex : null,
  );
  const rows = unlinked.filter((id) => statuses[id]);
  const failed = [
    ...(plex === null ? (['plex'] as const) : []),
    ...unlinked.filter((id) => !statuses[id]),
  ];
  // A link to one that isn't connected opens nothing
  const opened = ids.find((id) => id === link) ?? null;
  const last = ids.at(-1) ?? null;
  const whole = ids.filter((id) => id === last || id === opened);
  const ready = new Map((await Promise.all(whole.map(readAhead))).flat());
  const rowsTitle = last === null ? CONNECTIONS_COPY.groups.streaming : MORE;
  return (
    // Under 1280 its parts join the page's one column, each in its place
    // there (`page.tsx`)
    <div className="flex flex-col max-xl:contents">
      {failed.length === 0 ? (
        <PassesHint ids={ids} />
      ) : (
        <FailedApps ids={failed} />
      )}
      {last === null ? null : (
        <div className="order-2 xl:order-none">
          <Wallet ids={ids} opened={opened}>
            {ids.map(pass(ready))}
          </Wallet>
          <div className="mt-5" data-wallet-fades="" data-wallet-follows="">
            <HowItWorksRow />
          </div>
        </div>
      )}
      {rows.length === 0 ? null : (
        <RowsGroup
          className="max-xl:order-5 xl:mt-10 xl:first:mt-0"
          data-wallet-fades=""
          data-wallet-follows=""
          title={rowsTitle}
        >
          <div className={SERVICE_ROWS}>{rows.map(row)}</div>
        </RowsGroup>
      )}
    </div>
  );
}
