import type { AppSetup } from '@tvseri.es/schemas';

import { browserStorage } from '@/lib/browserStorage';
import { SETUP_HINT } from '@/lib/viewer/setupHintKey';

/** What the browser keeps of an open Finish setting up for pre-paint holding */
export type SetupHint = Readonly<Pick<AppSetup, 'count' | 'next' | 'title'>>;

/**
 * Keeps Finish setting up as the server last drew it, for one account: open
 * or closed. The next first paint holds its card on Home and the profile
 * (`data-setup`, `htmlHints.ts`). Written where the server draws the card
 * (Home, the profile) and by the welcome when it closes. Without storage
 * there is no hint.
 */
export function persistSetupHint(
  username: string | null,
  setup: SetupHint | null,
): void {
  if (!username) {
    return;
  }
  const [key, version] = SETUP_HINT;
  const body = setup
    ? { c: setup.count, n: setup.next, t: setup.title, u: username, v: version }
    : { u: username, v: version };
  try {
    browserStorage()?.setItem(key, JSON.stringify(body));
  } catch {
    // full or blocked storage: no hint
  }
}

/** Only what the hint keeps crosses to the client (`SetupHint`), never the whole answer */
export const setupHintOf = (setup: AppSetup | null): SetupHint | null =>
  setup ? { count: setup.count, next: setup.next, title: setup.title } : null;
