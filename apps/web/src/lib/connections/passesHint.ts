import { browserStorage } from '@/lib/browserStorage';
import { writeHint } from '@/lib/viewer/hintStorage';
import { HINT_KEYS } from '@/lib/viewer/htmlHints';

import type { AppBrand } from './services';

/**
 * Keeps the hint the pre-paint script reads (`lib/viewer/htmlHints.ts`)
 * current: how many apps are connected, for one account, written whenever
 * they are drawn (the signed-out clean-up is the script's)
 */
export function persistPassesHint(
  username: string | null,
  ids: ReadonlyArray<AppBrand>,
): void {
  if (!username) {
    return;
  }
  writeHint(
    browserStorage(),
    HINT_KEYS.passes,
    { n: ids.length, ...(ids.includes('plex') ? { p: 1 } : null) },
    username,
  );
}
