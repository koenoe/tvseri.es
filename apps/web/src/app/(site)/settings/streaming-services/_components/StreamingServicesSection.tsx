import { headers } from 'next/headers';

import {
  browserFactsFrom,
  browserSupport,
} from '@/lib/extension/browserSupport';
import { getRegionFromHeaders, resolveRegionFromHeaders } from '@/lib/geo';
import { loadRegionProviders } from '@/lib/watchProviders/regionProviders';
import { streamingServices } from '@/lib/watchProviders/streamingServices';
import { loadConnectionStatuses } from '../../_data/connections';
import { loadPlexStatus } from '../../_data/plex';
import { getSettingsSession } from '../../_data/session';
import { rowSyncFacts } from '../../_lib/rowSync';
import ServicesEditor from './ServicesEditor';

/**
 * The streamed part of Streaming services: the saved country (else where the
 * visitor is) picks the region, and the region picks the services listed. The
 * viewer's own selection comes from the session, never from the cache; where
 * each service that can sync (and Plex's media server) stands streams in after it.
 */
export default async function StreamingServicesSection() {
  const { accessToken, user } = await getSettingsSession();
  // Not awaited: the rows' sync lines stream in after the list. The same
  // statuses the settings frame reads, shared per request
  const syncFacts = Promise.all([
    loadConnectionStatuses(accessToken),
    loadPlexStatus(accessToken),
  ]).then(([statuses, plex]) => rowSyncFacts(statuses, plex));
  const headerStore = await headers();
  const detected = getRegionFromHeaders(headerStore, null);
  const region = resolveRegionFromHeaders(user, headerStore);
  // Services only: stores and aggregators aren't something you watch on
  const providers = streamingServices(await loadRegionProviders(region));
  const initialSelected = user.watchProviders ?? [];

  return (
    <ServicesEditor
      browser={browserSupport(browserFactsFrom(headerStore))}
      detected={detected}
      initialRegion={region}
      initialSelected={initialSelected}
      providers={providers}
      syncFacts={syncFacts}
    />
  );
}
