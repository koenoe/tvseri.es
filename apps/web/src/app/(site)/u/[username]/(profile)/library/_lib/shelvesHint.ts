import { WATCHING_FILTERS, type WatchingFilter } from '@tvseri.es/schemas';
import * as v from 'valibot';

import { browserStorage } from '@/lib/browserStorage';
import { readHint, writeHint } from '@/lib/viewer/hintStorage';
import { HINT_KEYS } from '@/lib/viewer/htmlHints';

import { HIDDEN_AT_ZERO, type OptionalShelf } from './shelfRows';

/** The token for one of Watching's filter chips (`WatchingFilterChips`) */
const chipToken = (filter: WatchingFilter) => `watching-${filter}`;

const ShelvesHintSchema = v.object({ s: v.string() });

/**
 * Keeps your Library's shelves hint current for the next first paint
 * (`lib/viewer/htmlHints.ts`): the shelves left out at 0 that your nav
 * draws now (from its counts), and the filter chips your Watching draws
 * beside All (`watchingFilters`, from Watching's page), so their ghosts
 * draw them too. Each writer leaves the other's part as it was. Wrong (a snooze ran
 * out since) costs one shift, as without a hint. Without storage there is
 * no hint.
 */
export function persistShelvesHint(
  username: string | null,
  update: Readonly<
    Partial<Record<OptionalShelf, number>> & {
      watchingFilters?: ReadonlyArray<WatchingFilter>;
    }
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
    ...WATCHING_FILTERS.filter((filter) =>
      drawn(chipToken(filter), update.watchingFilters?.includes(filter)),
    ).map(chipToken),
  ].join(' ');
  writeHint(storage, HINT_KEYS.shelves, { s }, username);
}
