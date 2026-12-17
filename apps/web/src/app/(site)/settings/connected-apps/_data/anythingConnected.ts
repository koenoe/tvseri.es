import 'server-only';

import { loadPlexStatus } from '@/lib/connections/loadPlex';
import { loadConnectionStatuses } from '@/lib/connections/loadStatuses';
import { getSettingsViewer } from '../../_data/session';

/**
 * Whether any service or Plex is linked: the rail shows Brought in, else How
 * it works in full (`passes-spec` §1.8). The same reads the cards make,
 * shared per request. A failed read counts as linked, so Brought in's own
 * boundary says what failed.
 */
export async function loadAnythingConnected(): Promise<boolean> {
  try {
    const { accessToken } = await getSettingsViewer();
    const [statuses, plex] = await Promise.all([
      loadConnectionStatuses(accessToken),
      loadPlexStatus(accessToken),
    ]);
    return (
      plex?.connected === true ||
      Object.values(statuses).some((status) => status?.connected === true)
    );
  } catch {
    return true;
  }
}
