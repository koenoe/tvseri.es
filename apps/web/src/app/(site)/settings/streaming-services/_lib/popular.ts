import type { WatchProvider } from '@tvseri.es/schemas';
import { connectionServiceOf, countryInSentence } from '@tvseri.es/utils';

import { type Fold, foldOf } from '@/lib/fold';

/** How many unselected services show before "Show all N". */
const VISIBLE_RESTING = 7;

export type Rest = Readonly<{
  /** A filter is typed: every match shows. */
  filtering: boolean;
  /**
   * Where Show all / Show fewer is offered (the app's fold rule, `lib/fold`:
   * more than 3 hidden, 2 on a phone); `none` while filtering.
   */
  fold: Fold;
  /** The tiles to render (all of them when only a phone folds). */
  tiles: ReadonlyArray<WatchProvider>;
  /** Folded on phones only: tiles past the first 7 hide there (CSS). */
  phoneFolded: boolean;
  /** Unselected services before the 7-cap. */
  total: number;
}>;

/**
 * The "Popular in …" card's tiles: the region's services in TMDB display
 * order, minus the ones already selected, narrowed by the filter, capped at 7
 * until "Show all" where the fold rule folds them.
 */
export function restOf({
  providers,
  query,
  selected,
  showAll,
}: Readonly<{
  providers: ReadonlyArray<WatchProvider>;
  query: string;
  selected: ReadonlyArray<WatchProvider>;
  showAll: boolean;
}>): Rest {
  const needle = query.trim().toLowerCase();
  const taken = new Set(selected.map((p) => p.id));
  // A connectable service is one service under any of its ids
  const takenServices = new Set(
    selected.flatMap((p) => connectionServiceOf(p) ?? []),
  );
  const isTaken = (p: WatchProvider) => {
    const service = connectionServiceOf(p);
    return taken.has(p.id) || (service !== null && takenServices.has(service));
  };
  const matching = providers.filter(
    (p) => !isTaken(p) && (!needle || p.name.toLowerCase().includes(needle)),
  );
  const filtering = needle !== '';
  const fold = filtering ? 'none' : foldOf(matching.length - VISIBLE_RESTING);
  const capped = fold === 'all' && !showAll;
  return {
    filtering,
    fold,
    phoneFolded: fold === 'phone' && !showAll,
    tiles: capped ? matching.slice(0, VISIBLE_RESTING) : matching,
    total: matching.length,
  };
}

/** The card's title: "Popular in the United Kingdom" or "Matching “sky”". */
export function popularLabel(regionName: string, query: string): string {
  const typed = query.trim();
  if (typed) {
    return `Matching “${typed}”`;
  }
  return `Popular in ${countryInSentence(regionName)}`;
}
