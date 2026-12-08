import type { LibraryIds } from '@tvseri.es/schemas';

import { isNewToViewer } from '@/lib/marking/librarySets';

/**
 * The cards a borrowed deck may offer: none in `taken`, none in the
 * viewer's library (`isNewToViewer`; all but `taken` when it didn't load)
 */
export function borrowable<T extends Readonly<{ id: number }>>(
  cards: ReadonlyArray<T>,
  taken: ReadonlySet<number>,
  library: LibraryIds | null,
): ReadonlyArray<T> {
  return withoutShows(cards, taken).filter(
    (card) => library === null || isNewToViewer(library, card.id),
  );
}

/** `items` without the shows in `ids`, in order */
export function withoutShows<T extends Readonly<{ id: number }>>(
  items: ReadonlyArray<T>,
  ids: ReadonlySet<number>,
): ReadonlyArray<T> {
  return items.filter((item) => !ids.has(item.id));
}
