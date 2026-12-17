import 'server-only';

import type { ConnectionService } from '@tvseri.es/schemas';
import HowItWorksRow from '@/components/connections/pass/HowItWorksRow';
import Wallet from '@/components/connections/pass/Wallet';
import RowsGroup from '@/components/connections/RowsGroup';
import { SERVICE_ROWS } from '@/components/connections/serviceRows';
import StreamedSlot from '@/components/ui/StreamedSlot';
import { CONNECTIONS_COPY } from '@/lib/connections/copy';
import { loadPlexStatus } from '@/lib/connections/loadPlex';
import { loadConnectionStatuses } from '@/lib/connections/loadStatuses';
import { serviceOrder } from '@/lib/connections/serviceOrder';
import { type AppBrand, connectedService } from '@/lib/connections/services';
import { walletFront, walletOrder } from '@/lib/connections/walletOrder';
import SectionErrorBoundary from '../../_components/SectionErrorBoundary';
import { getSettingsSession, getSettingsViewer } from '../../_data/session';
import type { loadOpenApp } from '../_data/appNeedingYou';
import PlexCard from './PlexCard';
import ServiceCard from './ServiceCard';
import ServiceSkeleton from './ServiceSkeleton';

/** The rows' words: the list's title, beside a wallet or alone */
const MORE = 'More you can connect';

/** Each service streams on its own, its skeleton holding its place */
const streamed = (pass: boolean) => (service: ConnectionService) => {
  const skeleton = (
    <ServiceSkeleton key={service} pass={pass} service={service} />
  );
  // The error card sizes itself on its placeholder: one in the flow
  const failed = (
    <ServiceSkeleton pass={pass} placed={false} service={service} />
  );
  return (
    <SectionErrorBoundary
      key={service}
      placeholder={failed}
      what={connectedService(service).name}
    >
      <StreamedSlot fallback={skeleton} name={service}>
        <ServiceCard service={service} />
      </StreamedSlot>
    </SectionErrorBoundary>
  );
};

/** Plex's pass streams on its own too, its head's ghost holding its place */
const PLEX_GHOST = <ServiceSkeleton pass service="plex" />;
const PLEX_FAILED = <ServiceSkeleton pass placed={false} service="plex" />;
const PLEX_PASS = (
  <SectionErrorBoundary key="plex" placeholder={PLEX_FAILED} what="Plex">
    <StreamedSlot fallback={PLEX_GHOST} name="plex-pass">
      <PlexCard />
    </StreamedSlot>
  </SectionErrorBoundary>
);

/**
 * The pass in front is read in the wallet's own boundary, head and face as
 * one piece: a ghost of its head alone would grow when the face came. The
 * passes behind show their heads only, so their ghosts hold exactly their
 * places and each streams on its own.
 */
const inWallet = (front: AppBrand) => (id: AppBrand) => {
  if (id !== front) {
    return id === 'plex' ? PLEX_PASS : streamed(true)(id);
  }
  if (id === 'plex') {
    return (
      <SectionErrorBoundary key="plex" placeholder={PLEX_FAILED} what="Plex">
        <PlexCard />
      </SectionErrorBoundary>
    );
  }
  const failed = <ServiceSkeleton pass placed={false} service={id} />;
  return (
    <SectionErrorBoundary
      key={id}
      placeholder={failed}
      what={connectedService(id).name}
    >
      <ServiceCard service={id} />
    </SectionErrorBoundary>
  );
};

/**
 * Plex and the linked services as passes in the wallet, newest activity in front
 * (`walletOrder`), How it works at its end, then the rest as rows: the
 * statuses read once for the page (the same reads each card makes, shared
 * per request) and the member's list, so the order is known before any
 * card is drawn.
 */
export default async function ServiceCards({
  openApp,
}: Readonly<{
  /** The pass in front on arrival, and the one whose page opens (`loadOpenApp`) */
  openApp: ReturnType<typeof loadOpenApp>;
}>) {
  // Side by side: the statuses need only the token, not the account read.
  // Plex's is read once per request (its own card and Media server read it
  // too); unread, it stays out of the wallet and its own hole says so
  const token = getSettingsViewer().then(({ accessToken }) => accessToken);
  const [{ user }, statuses, plex, { asked, needing }] = await Promise.all([
    getSettingsSession(),
    token.then(loadConnectionStatuses),
    token.then(loadPlexStatus),
    openApp,
  ]);
  const { order } = serviceOrder(statuses, user.watchProviders ?? []);
  const {
    front: newest,
    ids,
    rows,
  } = walletOrder(order, statuses, plex?.connected ? plex : null);
  const opened = ids.find((id) => id === asked) ?? null;
  const front = walletFront({ ids, needing, newest, opened, statuses });
  const rowsTitle = front === null ? CONNECTIONS_COPY.groups.streaming : MORE;
  return (
    // On a phone its parts join the page's one column, each in its place
    // there (`page.tsx`): the wallet first, the rows under the computer card
    <div className="flex flex-col gap-5 max-lg:contents">
      {front === null ? null : (
        <div className="flex flex-col gap-5 max-lg:order-2" data-wallet="">
          <Wallet front={front} ids={ids} opened={opened}>
            {ids.map(inWallet(front))}
          </Wallet>
          {/* It slides with the wallet's reorder (`slideBelow`) */}
          <div data-follows="">
            <HowItWorksRow />
          </div>
        </div>
      )}
      {rows.length === 0 ? null : (
        <RowsGroup
          className="max-lg:order-5 lg:mt-5 lg:first:mt-0"
          data-follows=""
          data-wallet-hides=""
          title={rowsTitle}
        >
          <div className={SERVICE_ROWS}>{rows.map(streamed(false))}</div>
        </RowsGroup>
      )}
    </div>
  );
}
