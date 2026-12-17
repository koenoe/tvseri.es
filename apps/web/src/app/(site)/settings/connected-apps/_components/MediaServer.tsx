import 'server-only';

import MediaServerGroup from '@/components/connections/MediaServerGroup';
import PlexRow from '@/components/connections/pass/PlexRow';
import { loadPlexStatus } from '@/lib/connections/loadPlex';
import { plexCardAnswer } from '@/lib/connections/plexPass';
import { getSettingsViewer } from '../../_data/session';

/**
 * Media server while Plex isn't linked: the heading and Plex's row, whose
 * press issues its pass (`passes-spec` §1.7). Nothing while linked: Plex
 * is a pass in the wallet. A failed status read throws to the boundary
 * rather than claim "Not connected".
 */
export default async function MediaServer() {
  const { accessToken } = await getSettingsViewer();
  const status = await loadPlexStatus(accessToken);
  if (!status) {
    throw new Error('Plex status unavailable');
  }
  if (status.connected) {
    return null;
  }
  const card = plexCardAnswer(status);
  return card.create ? (
    <MediaServerGroup>
      <PlexRow
        name={card.name}
        text={card.status.text}
        toast={card.create.toast}
      />
    </MediaServerGroup>
  ) : null;
}
