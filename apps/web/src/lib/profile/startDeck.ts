import type {
  Circle,
  LibraryIds,
  ListItemWithFacts,
  TvSeries,
} from '@tvseri.es/schemas';

import { statusLabel } from '@/lib/format/status';

import { borrowable } from './borrowable';
import { type StartCard, seasonsLabel } from './startCards';

/**
 * Pick one's deck: the owner's watchlist once it holds enough series, else
 * what the people they follow finished, else Popular this week.
 */

/** The most saved series one deal can reach */
export const SAVED_LIMIT = 20;
/** Saved series before the deck is your watchlist: with fewer, Pick again would pick from one or two */
const OWN_DECK = 3;
/** Saved cards that get their network (one cached series read each) */
const WITH_NETWORK = 8;
/** A borrowed deck's cards (a short fan) */
const BORROWED = 8;
/** Enough of Popular this week for a full deck after Up next's three borrowed series */
const POPULAR = 12;

/** The saved series a deck can deal: a card is its poster */
export const savedWithPoster = (
  items: ReadonlyArray<ListItemWithFacts>,
): ReadonlyArray<ListItemWithFacts> => items.filter((item) => item.posterImage);

export const isOwnDeck = (saved: ReadonlyArray<ListItemWithFacts>): boolean =>
  saved.length >= OWN_DECK;

/** Each saved card's series for its network, null past the first few */
export const savedSeries = (
  saved: ReadonlyArray<ListItemWithFacts>,
  load: (id: number) => Promise<TvSeries | null>,
): Promise<ReadonlyArray<TvSeries | null>> =>
  Promise.all(
    saved.map((item, index) => (index < WITH_NETWORK ? load(item.id) : null)),
  );

export const savedWords = (
  item: ListItemWithFacts,
): Pick<StartCard, 'seasons' | 'status'> => ({
  seasons: seasonsLabel(item.facts?.seasonCount ?? 1, true),
  status: statusLabel({
    renewedSeason: item.facts?.renewedSeason,
    status: item.facts?.status ?? item.status,
  }),
});

/**
 * The circle's picks also hold favourites; those stay out, so the badge
 * "Finished by people you follow" is always true.
 */
export const finishedPickIds = (circle: Circle | null): ReadonlyArray<number> =>
  (circle?.picks ?? [])
    .filter((pick) => pick.kind === 'finished')
    .map((pick) => pick.show.id);

export const popularDeck = (
  shows: ReadonlyArray<TvSeries>,
): ReadonlyArray<TvSeries> =>
  shows.filter((show) => show.posterImage).slice(0, POPULAR);

/** The cards a borrowed deck deals (`borrowable`), as many as its fan holds */
export const borrowedDeck = <T extends Readonly<{ id: number }>>(
  cards: ReadonlyArray<T>,
  taken: ReadonlySet<number>,
  library: LibraryIds | null,
): ReadonlyArray<T> => borrowable(cards, taken, library).slice(0, BORROWED);
