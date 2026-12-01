import type { LibraryIds } from '@tvseri.es/schemas';

import { readDisplayUsername } from '@/auth/displayUsername';
import { browserStorage } from '@/lib/browserStorage';
import { removeHint, writeHint } from '@/lib/viewer/hintStorage';
import { HINT_KEYS } from '@/lib/viewer/htmlHints';

import type { MarkingStoreApi } from './store';

/** Most ids kept: a library past this keeps its most recent (the last in each list). */
const MAX_HINT_IDS = 5000;

/**
 * The hint's ids (stored versioned, for one account). A show counts as
 * tracked when it is finished, in progress, or started at all (watched,
 * skipped or the prompt answered, `started`): a show taken out of In
 * progress by hand, or only skipped, is in no list, but "Seen it before?"
 * still isn't for it, and without it here the prompt flashed and collapsed.
 */
export const libraryHintIds = (library: LibraryIds): ReadonlyArray<number> =>
  [
    ...new Set([
      ...library.watched,
      ...library.inProgress,
      ...(library.started ?? []),
    ]),
  ].slice(-MAX_HINT_IDS);

/**
 * Keeps the localStorage hint current with the store's library ids (loaded
 * once per tab, updated by marks): written whenever they change, removed
 * when the viewer is signed out. Without storage there is no hint and the
 * page draws without one. Returns the unsubscribe.
 */
export function persistLibraryHint(store: MarkingStoreApi): () => void {
  let last: unknown;
  return store.subscribe((state) => {
    const { library } = state;
    if (library === last) {
      return;
    }
    last = library;
    if (library.status === 'signed-out') {
      removeHint(browserStorage(), HINT_KEYS.library);
      return;
    }
    const username = readDisplayUsername(document.cookie);
    if (library.status === 'ready' && username) {
      writeHint(
        browserStorage(),
        HINT_KEYS.library,
        { ids: libraryHintIds(library.ids) },
        username,
      );
    }
  });
}
