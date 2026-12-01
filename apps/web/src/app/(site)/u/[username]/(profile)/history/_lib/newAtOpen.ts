import type { LibraryIds } from '@tvseri.es/schemas';

import { isNewToViewer } from '@/lib/marking/librarySets';

/**
 * What the server read of a visitor's library for the diary's first page:
 * its shows (`shown`) and those new to the viewer (`fresh`), so the + and
 * "New to you" are in the first paint instead of arriving with the library
 * after hydration (which moved every runtime on a phone, where the + takes
 * its own column). A page of 100 episodes names at most 100 shows, so
 * the props stay small where the whole library would not.
 */
export type NewAtOpen = Readonly<{
  fresh: ReadonlyArray<number>;
  shown: ReadonlyArray<number>;
}>;

export function newAtOpen(
  items: ReadonlyArray<Readonly<{ seriesId: number }>>,
  ids: LibraryIds,
): NewAtOpen {
  const shown = [...new Set(items.map((item) => item.seriesId))];
  return {
    fresh: shown.filter((seriesId) => isNewToViewer(ids, seriesId)),
    shown,
  };
}
