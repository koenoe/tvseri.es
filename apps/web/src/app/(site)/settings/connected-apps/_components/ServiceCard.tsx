import 'server-only';

import type { ConnectionService } from '@tvseri.es/schemas';
import { headers } from 'next/headers';
import ServicePass from '@/components/connections/pass/ServicePass';
import { loadNotThisShow } from '@/lib/connections/loadNotThisShow';
import { loadConnectionStatus } from '@/lib/connections/loadStatuses';
import { loadWebPass } from '@/lib/connections/loadWebPass';
import { loadConnectionUnresolved } from '@/lib/connections/review/loadUnresolved';
import { serviceCardPlan } from '@/lib/connections/serviceCard';
import { browserFactsFrom } from '@/lib/extension/browserSupport';
import { getSettingsViewer } from '../../_data/session';
import ServiceNotThisShow from './ServiceNotThisShow';
import ServiceReview from './ServiceReview';

const EMPTY_PAGE = { items: [], nextCursor: null };

/**
 * One service, read on the server so the first paint shows the real state:
 * its pass (`webCardOf`, the app's card in the web's words) or its row. The
 * request's headers decide whether this browser can run the extension; the
 * hole is per viewer and never cached. A failed read throws to the error
 * boundary rather than claim "Not connected".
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
  const plan = serviceCardPlan(
    service,
    loaded,
    role,
    browserFactsFrom(request),
  );
  const { review: reviewPlan } = plan;
  const [card, page, notThisShowItems] = await Promise.all([
    loadWebPass(service, loaded, role),
    reviewPlan?.readPage ? unresolved : null,
    remembered,
  ]);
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
    <ServicePass
      browser={plan.browser}
      card={card}
      notThisShow={notThisShow}
      review={review}
      status={loaded.connected ? plan.status : null}
    />
  );
}
