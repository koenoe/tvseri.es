'use client';

import MediaServerGroup from '@/components/connections/MediaServerGroup';
import PlexPanel from '@/components/connections/PlexPanel';

import type { WelcomeConnections } from '../../_lib/types';
import { PLEX_GROUP } from './HistoryGhost';

/** Bring in your history's Plex, on every browser: below the services */
export default function WelcomePlex({
  connections,
}: Readonly<{ connections: WelcomeConnections }>) {
  if (!connections.plex) {
    return null;
  }
  return (
    <div className={PLEX_GROUP} data-slot="welcome-plex">
      <MediaServerGroup>
        <PlexPanel
          {...connections.plex}
          prefix={connections.plexPrefix}
          scrobbles={null}
        />
      </MediaServerGroup>
    </div>
  );
}
