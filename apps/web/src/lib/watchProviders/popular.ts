import type { WatchProvider } from '@tvseri.es/schemas';
import { countryInSentence } from '@tvseri.es/utils';

import { type Fold, foldOf } from '@/lib/fold';

import { holdsService } from './sameService';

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
  /** Unselected services before the cap. */
  total: number;
}>;

/**
 * The region's services in TMDB display order, minus the ones already selected,
 * narrowed by the filter, capped at `resting` (7) until "Show all" where the
 * fold rule folds them. The welcome's picker passes no `selected` (its picks
 * stay in place), its viewport's `resting` count and a higher `cap`: it
 * renders every slot its CSS may show on frame 0 (`viewportFit`).
 */
export function restOf({
  cap,
  providers,
  query,
  resting = VISIBLE_RESTING,
  selected,
  showAll,
}: Readonly<{
  /** Tiles a folded grid renders (`resting` unless CSS hides the rest) */
  cap?: number;
  providers: ReadonlyArray<WatchProvider>;
  query: string;
  /** Tiles at rest before "Show all" */
  resting?: number;
  selected: ReadonlyArray<WatchProvider>;
  showAll: boolean;
}>): Rest {
  const needle = query.trim().toLowerCase();
  const isTaken = holdsService(selected);
  const matching = providers.filter(
    (p) => !isTaken(p) && (!needle || p.name.toLowerCase().includes(needle)),
  );
  const filtering = needle !== '';
  const fold = filtering ? 'none' : foldOf(matching.length - resting);
  const capped = fold === 'all' && !showAll;
  return {
    filtering,
    fold,
    phoneFolded: fold === 'phone' && !showAll,
    tiles: capped ? matching.slice(0, cap ?? resting) : matching,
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
