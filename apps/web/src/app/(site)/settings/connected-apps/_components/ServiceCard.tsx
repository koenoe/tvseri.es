import 'server-only';

import type { ConnectionService } from '@tvseri.es/schemas';
import { headers } from 'next/headers';
import ServicePanel from '@/components/connections/ServicePanel';
import { loadLastShow } from '@/lib/connections/lastShow';
import { loadNotThisShow } from '@/lib/connections/loadNotThisShow';
import { loadConnectionStatus } from '@/lib/connections/loadStatuses';
import { serviceCardPlan } from '@/lib/connections/serviceCard';
import { connectedService } from '@/lib/connections/services';
import { browserFactsFrom } from '@/lib/extension/browserSupport';
import { loadConnectionUnresolved } from '../../_data/connectionUnresolved';
import { getSettingsViewer } from '../../_data/session';
import LiveActivity from './LiveActivity';
import ServiceNotThisShow from './ServiceNotThisShow';
import ServiceReview from './ServiceReview';

const EMPTY_PAGE = { items: [], nextCursor: null };

/**
 * Read on the server so the first paint shows the real state. The request's
 * headers decide whether this browser can run the extension; the hole is per
 * viewer and never cached, so reading them costs nothing. A failed read throws
 * to the error boundary rather than claim "Not connected".
 */
export default async function ServiceCard({
  service,
}: Readonly<{ service: ConnectionService }>) {
  const [{ accessToken, role }, request] = await Promise.all([
    getSettingsViewer(),
    headers(),
  ]);
  // Started beside the status rather than after it. It never rejects, so
  // leaving it unused (nothing to review) is safe
  const unresolved = loadConnectionUnresolved(accessToken, service);
  const remembered = loadNotThisShow(accessToken, service);
  const loaded = await loadConnectionStatus(accessToken, service);
  if (!loaded) {
    throw new Error(`${service} status unavailable`);
  }
  const plan = serviceCardPlan(
    service,
    loaded,
    role,
    browserFactsFrom(request),
  );
  const { review: reviewPlan, spotlight } = plan;
  const [show, page, notThisShowItems] = await Promise.all([
    spotlight ? loadLastShow(spotlight.seriesId, spotlight.title) : null,
    reviewPlan?.readPage ? unresolved : null,
    remembered,
  ]);
  const { copy } = connectedService(service);
  const activity = show ? (
    <LiveActivity
      app={service}
      heading={copy.activityHeading}
      recent={loaded.recent}
      show={show}
      week={loaded.week}
    />
  ) : null;
  // A page that couldn't be read leaves the list out; overflow alone needs none
  const reviewPage = reviewPlan?.readPage ? page : EMPTY_PAGE;
  const review =
    reviewPlan && reviewPage ? (
      <ServiceReview
        count={reviewPlan.count}
        overflow={reviewPlan.overflow}
        page={reviewPage}
      />
    ) : null;
  // Kept across a Disconnect: listed whenever any are remembered
  const notThisShow =
    notThisShowItems.length > 0 ? (
      <ServiceNotThisShow items={notThisShowItems} />
    ) : null;
  return (
    <ServicePanel
      activity={activity}
      browser={plan.browser}
      notThisShow={notThisShow}
      review={review}
      service={service}
      status={plan.status}
      syncNow={plan.syncNow}
    />
  );
}
