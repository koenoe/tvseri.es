import {
  LIBRARY_SHELVES,
  type LibraryCounts,
  type LibraryShelf,
} from '@tvseri.es/schemas';

/** Shelves left out at 0: an empty one says nothing worth saying */
export const HIDDEN_AT_ZERO = ['stopped', 'snoozed'] as const;

export type OptionalShelf = (typeof HIDDEN_AT_ZERO)[number];

export const isOptional = (shelf: LibraryShelf): shelf is OptionalShelf =>
  (HIDDEN_AT_ZERO as ReadonlyArray<LibraryShelf>).includes(shelf);

/**
 * The shelves every viewer sees, the one on screen always (it stays,
 * highlighted, when its last series leaves): Stopped and Snoozed not at 0,
 * and Up to date only when counted (an API from before it doesn't)
 */
export function shelvesFor(
  counts: LibraryCounts | null,
  active: LibraryShelf,
): ReadonlyArray<LibraryShelf> {
  return LIBRARY_SHELVES.filter((shelf) => {
    if (active === shelf) {
      return true;
    }
    if (isOptional(shelf)) {
      return (counts?.[shelf] ?? 0) > 0;
    }
    return shelf !== 'up-to-date' || counts?.[shelf] !== undefined;
  });
}
