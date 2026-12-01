import { browserStorage } from '@/lib/browserStorage';
import { writeHint } from '@/lib/viewer/hintStorage';
import { HINT_KEYS } from '@/lib/viewer/htmlHints';

/**
 * Keeps Home's This week for you hint current for the next first paint
 * (`lib/viewer/htmlHints.ts`): whether the viewer's week was empty, for
 * one account. Wrong either way costs one shift: a week that fills shows
 * up where nothing was held, one that empties folds its placeholder, as
 * without a hint. Without storage there is no hint.
 */
export function persistWeekHint(username: string | null, empty: boolean): void {
  if (!username) {
    return;
  }
  writeHint(browserStorage(), HINT_KEYS.week, { e: empty ? 1 : 0 }, username);
}
