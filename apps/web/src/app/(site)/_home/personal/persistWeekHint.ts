import { WEEK_HINT_KEY, WEEK_HINT_VERSION } from '@/lib/viewer/htmlHints';

/**
 * Keeps Home's This week for you hint current for the next first paint
 * (`lib/viewer/htmlHints.ts`): whether the viewer's week was empty, for
 * one account. Wrong either way costs one shift: a week that fills shows
 * up where nothing was held, one that empties folds its placeholder, as
 * without a hint. Every access can throw: then there is no hint.
 */
export function persistWeekHint(username: string | null, empty: boolean): void {
  if (!username) {
    return;
  }
  try {
    window.localStorage.setItem(
      WEEK_HINT_KEY,
      JSON.stringify({ e: empty ? 1 : 0, u: username, v: WEEK_HINT_VERSION }),
    );
  } catch {
    // no storage, no hint
  }
}
