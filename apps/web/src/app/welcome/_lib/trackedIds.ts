import type { LibraryIds } from '@tvseri.es/schemas';
import type { StoreApi } from 'zustand/vanilla';

import type { LibraryState } from '@/lib/marking/store';

type LibraryStore = Pick<
  StoreApi<Readonly<{ library: LibraryState }>>,
  'getState' | 'subscribe'
>;

/** How long a grid waits for the library before asking every series */
const LIBRARY_WAIT_MS = 2000;

const inLists = (ids: LibraryIds): ReadonlySet<number> =>
  new Set([
    ...ids.inProgress,
    ...(ids.started ?? []),
    ...(ids.stopped ?? []),
    ...(ids.upToDate ?? []),
    ...ids.watched,
    ...ids.watchlist,
  ]);

/**
 * The series the viewer has any state on (every list but favourites), once
 * the tab's library has loaded: a tile outside them is unpicked without a
 * states read, so a new member asks none. Null when the library can't say
 * (a failed read): ask every series.
 */
export function trackedIds(
  marking: LibraryStore,
): Promise<ReadonlySet<number> | null> {
  const settled = (library: LibraryState) =>
    library.status === 'ready'
      ? inLists(library.ids)
      : library.status === 'error' || library.status === 'signed-out'
        ? null
        : undefined;
  const now = settled(marking.getState().library);
  if (now !== undefined) {
    return Promise.resolve(now);
  }
  return new Promise((resolve) => {
    const done = (ids: ReadonlySet<number> | null) => {
      stop();
      clearTimeout(timer);
      resolve(ids);
    };
    const stop = marking.subscribe(({ library }) => {
      const ids = settled(library);
      if (ids !== undefined) {
        done(ids);
      }
    });
    // a library that never comes must not hold the grid back
    const timer = setTimeout(() => done(null), LIBRARY_WAIT_MS);
  });
}
