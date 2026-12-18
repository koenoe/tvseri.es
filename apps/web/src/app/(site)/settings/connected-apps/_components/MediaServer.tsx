import 'server-only';

import MediaServerGroup from '@/components/connections/MediaServerGroup';
import PlexRow from '@/components/connections/pass/PlexRow';
import { loadPlexStatus } from '@/lib/connections/loadPlex';
import { plexCardAnswer } from '@/lib/connections/plexPass';
import { getSettingsViewer } from '../../_data/session';

/**
 * Media server while Plex isn't linked: the heading and Plex's row, whose
 * press issues its pass (`passes-spec` §1.7). Nothing while linked: Plex
 * is a pass in the wallet. Nor when its status couldn't be read: the stack
 * says that (`FailedApps`).
 */
export default async function MediaServer() {
  const { accessToken } = await getSettingsViewer();
  const status = await loadPlexStatus(accessToken);
  if (!status || status.connected) {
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
