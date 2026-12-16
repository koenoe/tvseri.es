import 'server-only';

import StreamedSlot from '@/components/ui/StreamedSlot';
import { loadConnectionStatuses } from '@/lib/connections/loadStatuses';
import { serviceOrder } from '@/lib/connections/serviceOrder';
import { connectedService } from '@/lib/connections/services';
import SectionErrorBoundary from '../../_components/SectionErrorBoundary';
import { getSettingsSession, getSettingsViewer } from '../../_data/session';
import ServiceCard from './ServiceCard';
import ServiceSkeleton from './ServiceSkeleton';
import StableOrder from './StableOrder';

/**
 * Above the services the member doesn't have: they're the rest (the 8px
 * over it plus the cards' gap give the group's own air)
 */
const MORE = (
  <p className="mt-2 flex items-center gap-3 text-overline text-white/60 uppercase after:h-px after:flex-1 after:bg-white/8">
    More you can connect
  </p>
);

/**
 * Problems first, then in the order of the member's services (`serviceOrder`),
 * then "More you can connect" over the ones they don't have: the statuses read
 * once for the page (the same reads each card makes, shared per request) and
 * the member's list (the settings frame's `GET /me`), so the order is known
 * before any card is drawn. The order, the divider with it, holds while the
 * viewer stays (`StableOrder`).
 */
export default async function ServiceCards() {
  // Side by side: the statuses need only the token, not the account read
  const [{ user }, statuses] = await Promise.all([
    getSettingsSession(),
    getSettingsViewer().then(({ accessToken }) =>
      loadConnectionStatuses(accessToken),
    ),
  ]);
  const { more, order } = serviceOrder(statuses, user.watchProviders ?? []);
  const items = order.map((service) => {
    const skeleton = <ServiceSkeleton key={service} service={service} />;
    const node = (
      <SectionErrorBoundary
        key={service}
        placeholder={skeleton}
        what={connectedService(service).name}
      >
        <StreamedSlot fallback={skeleton} name={service}>
          <ServiceCard service={service} />
        </StreamedSlot>
      </SectionErrorBoundary>
    );
    return { id: service, node };
  });
  return (
    <StableOrder
      items={[
        ...items.slice(0, more),
        { between: true, id: 'more', node: MORE },
        ...items.slice(more),
      ]}
    />
  );
}
