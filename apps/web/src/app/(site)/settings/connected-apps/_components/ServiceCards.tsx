import 'server-only';

import StreamedSlot from '@/components/ui/StreamedSlot';
import SectionErrorBoundary from '../../_components/SectionErrorBoundary';
import { loadConnectionStatuses } from '../../_data/connections';
import { getSettingsViewer } from '../../_data/session';
import { connectedService } from '../../_lib/services';
import { serviceOrder } from '../_lib/serviceOrder';
import ServiceCard from './ServiceCard';
import ServiceSkeleton from './ServiceSkeleton';
import StableOrder from './StableOrder';

/**
 * The streaming services' cards, problems first (`serviceOrder`): their
 * statuses read once for the page (the same reads each card makes, shared
 * per request), so the order is known before any card is drawn. Each card
 * then streams into its own hole as before. The order holds while the
 * viewer stays (`StableOrder`).
 */
export default async function ServiceCards() {
  const { accessToken } = await getSettingsViewer();
  const order = serviceOrder(await loadConnectionStatuses(accessToken));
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
  return <StableOrder items={items} />;
}
