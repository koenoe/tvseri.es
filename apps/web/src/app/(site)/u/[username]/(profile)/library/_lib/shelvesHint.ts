import { browserStorage } from '@/lib/browserStorage';
import { writeHint } from '@/lib/viewer/hintStorage';
import { HINT_KEYS } from '@/lib/viewer/htmlHints';

import { HIDDEN_AT_ZERO, type OptionalShelf } from './shelfRows';

/**
 * Keeps your Library's shelves hint current for the next first paint
 * (`lib/viewer/htmlHints.ts`): the shelves left out at 0 that your nav
 * draws now, so its ghost draws them too. Wrong (a snooze ran out since)
 * costs one shift, as without a hint. Without storage there is no hint.
 */
export function persistShelvesHint(
  username: string | null,
  counts: Readonly<Partial<Record<OptionalShelf, number>>>,
): void {
  if (!username) {
    return;
  }
  const s = HIDDEN_AT_ZERO.filter((shelf) => (counts[shelf] ?? 0) > 0).join(
    ' ',
  );
  writeHint(browserStorage(), HINT_KEYS.shelves, { s }, username);
}
