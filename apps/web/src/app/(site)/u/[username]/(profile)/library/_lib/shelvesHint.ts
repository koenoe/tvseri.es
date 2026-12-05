import * as v from 'valibot';

import { browserStorage } from '@/lib/browserStorage';
import { readHint, writeHint } from '@/lib/viewer/hintStorage';
import { HINT_KEYS } from '@/lib/viewer/htmlHints';

import { HIDDEN_AT_ZERO, type OptionalShelf } from './shelfRows';

/** The token for Watching's filter row (`WatchingFilterChips`) */
const WATCHING_FILTERS = 'watching-filters';

const ShelvesHintSchema = v.object({ s: v.string() });

/**
 * Keeps your Library's shelves hint current for the next first paint
 * (`lib/viewer/htmlHints.ts`): the shelves left out at 0 that your nav
 * draws now (from its counts), and whether your Watching draws its filter
 * row (`watchingFilters`, from Watching's page), so their ghosts draw them
 * too. Each writer leaves the other's part as it was. Wrong (a snooze ran
 * out since) costs one shift, as without a hint. Without storage there is
 * no hint.
 */
export function persistShelvesHint(
  username: string | null,
  update: Readonly<
    Partial<Record<OptionalShelf, number>> & { watchingFilters?: boolean }
  >,
): void {
  if (!username) {
    return;
  }
  const storage = browserStorage();
  const was = new Set(
    readHint(storage, HINT_KEYS.shelves, ShelvesHintSchema, username)?.s.split(
      ' ',
    ),
  );
  const drawn = (token: string, now: boolean | undefined) =>
    now ?? was.has(token);
  const s = [
    ...HIDDEN_AT_ZERO.filter((shelf) =>
      drawn(shelf, update[shelf] === undefined ? undefined : update[shelf] > 0),
    ),
    ...(drawn(WATCHING_FILTERS, update.watchingFilters)
      ? [WATCHING_FILTERS]
      : []),
  ].join(' ');
  writeHint(storage, HINT_KEYS.shelves, { s }, username);
}
