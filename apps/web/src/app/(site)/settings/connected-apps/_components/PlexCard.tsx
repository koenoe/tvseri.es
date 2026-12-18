import 'server-only';

import PlexPass from '@/components/connections/pass/PlexPass';
import { loadActivity } from '@/lib/connections/loadActivity';
import { loadPlexStatus } from '@/lib/connections/loadPlex';
import { loadPlexReads, plexCardAnswer } from '@/lib/connections/plexPass';
import { isLinkedPlexCard } from '@/lib/connections/plexPassView';
import { getSettingsViewer } from '../../_data/session';

/**
 * Plex's pass in the wallet, per user and never cached: the app's card
 * (`plexCardAnswer`, one rule for both), with its last scrobble's poster
 * and its week. Never the webhook token: it is a bearer secret, fetched
 * only on Show or Copy (`revealPlexUrl`). A failed status read throws to
 * its boundary rather than claim anything.
 */
export default async function PlexCard() {
  const { accessToken } = await getSettingsViewer();
  const status = await loadPlexStatus(accessToken);
  if (!status) {
    throw new Error('Plex status unavailable');
  }
  if (!status.connected) {
    // Unlinked since the wallet was ordered: its row under Media server says so
    return null;
  }
  const [activity, reads] = await Promise.all([
    loadActivity('Plex', status),
    loadPlexReads(status),
  ]);
  const answer = plexCardAnswer(status, reads);
  // The app's answer leaves a paused Plex's week out; here its face stays whole
  const card = answer.lastWatched
    ? { ...answer, week: reads?.week ?? null }
    : answer;
  return isLinkedPlexCard(card) ? (
    <PlexPass
      activity={activity}
      card={card}
      lastReceivedAt={status.lastReceivedAt}
    />
  ) : null;
}
