import type { LibraryIds } from '@tvseri.es/schemas';

import { librarySets } from '@/lib/marking/librarySets';

/** What someone's show is to the person looking */
export type Relation =
  | 'both-love'
  | 'both-stopped'
  | 'new'
  | 'seen'
  | 'watching'
  | 'watchlist';

export const RELATION_LABEL: Readonly<Record<Relation, string>> = {
  'both-love': 'You both like this',
  'both-stopped': 'You both stopped it',
  new: 'New to you',
  seen: 'You’ve seen it',
  watching: 'You’re watching it',
  watchlist: 'On your watchlist',
};

/**
 * One relation per show, strongest first, from the viewer's library ids.
 * "You both like this" needs the owner's favourite too: the overview's
 * Favourites block is all favourites (the default), a Library tile passes
 * its own `on.favourite`. Otherwise a viewer's favourite reads as seen.
 * "You both stopped it" needs the owner's stop (a tile's `on.stopped`) and
 * the viewer's (`ids.stopped`): one stop alone is no shared one.
 */
export function relationOf(
  ids: LibraryIds,
  seriesId: number,
  {
    ownerFavourite = true,
    ownerStopped = false,
  }: Readonly<{ ownerFavourite?: boolean; ownerStopped?: boolean }> = {},
): Relation {
  const sets = librarySets(ids);
  if (ownerFavourite && sets.favorites.has(seriesId)) {
    return 'both-love';
  }
  if (ownerStopped && ids.stopped?.includes(seriesId)) {
    return 'both-stopped';
  }
  if (sets.favorites.has(seriesId)) {
    return 'seen';
  }
  // a show you stopped is one you've seen, not one you're watching
  if (sets.watched.has(seriesId) || ids.stopped?.includes(seriesId)) {
    return 'seen';
  }
  if (sets.inProgress.has(seriesId)) {
    return 'watching';
  }
  if (sets.watchlist.has(seriesId)) {
    return 'watchlist';
  }
  return 'new';
}
