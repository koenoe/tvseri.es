import type { AppSetup } from '@tvseri.es/schemas';

import { browserStorage } from '@/lib/browserStorage';
import { writeHint } from '@/lib/viewer/hintStorage';
import { SETUP_HINT } from '@/lib/viewer/setupHintKey';

/** What the browser keeps of an open Finish setting up (only that it was open holds the card: `htmlHints.ts`) */
export type SetupHint = Readonly<Pick<AppSetup, 'count' | 'next'>>;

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
  const body = setup ? { c: setup.count, n: setup.next } : {};
  writeHint(browserStorage(), SETUP_HINT, body, username);
}

/** Only what the hint keeps crosses to the client (`SetupHint`), never the whole answer */
export const setupHintOf = (setup: AppSetup | null): SetupHint | null =>
  setup ? { count: setup.count, next: setup.next } : null;
