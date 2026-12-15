import { browserStorage } from '@/lib/browserStorage';
import type { PlexState } from '@/lib/connections/plexState';
import { writeHint } from '@/lib/viewer/hintStorage';
import { HINT_KEYS } from '@/lib/viewer/htmlHints';

/**
 * Keeps the hint the pre-paint script reads (`lib/viewer/htmlHints.ts`)
 * current: the card's state, for one account, written whenever it is known
 * or changes (the signed-out clean-up is the pre-paint script's). Without
 * storage there is no hint and the placeholder is the not-connected card.
 */
export function persistPlexHint(
  username: string | null,
  state: PlexState,
): void {
  if (!username) {
    return;
  }
  writeHint(
    browserStorage(),
    HINT_KEYS.plex,
    // A broken card has the waiting card's shape; the pre-paint script
    // knows the four states only
    { s: state === 'broken' ? 'wait' : state },
    username,
  );
}
