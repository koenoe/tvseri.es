import type { TvSeries } from '@tvseri.es/schemas';

import { mostPopularDrawable } from './weekRelease';

const MAX_ITEMS = 20;

/**
 * Well known: TMDB popularity is a rolling score (the top series sit in the
 * hundreds), which is all a new series has; votes are lifetime attention,
 * which a returning one keeps between seasons.
 */
const WELL_KNOWN = Object.freeze({ popularity: 150, voteCount: 3000 });

const isWellKnown = ({ popularity, voteCount }: TvSeries) =>
  popularity >= WELL_KNOWN.popularity || voteCount >= WELL_KNOWN.voteCount;

/**
 * The most popular of the window, by day (a day's own by popularity), and the
 * one that leads: the nearest well-known series with a backdrop to draw wide.
 * Popularity decides which are kept, or a busy first week fills the row.
 */
export const choosePremieres = <
  T extends Readonly<{ date: string; series: TvSeries }>,
>(
  drafts: ReadonlyArray<T>,
): ReadonlyArray<T & Readonly<{ lead?: true }>> => {
  const kept = [
    ...mostPopularDrawable(
      drafts,
      MAX_ITEMS,
      ({ posterImage }) => !!posterImage,
    ),
  ].sort((a, b) => a.date.localeCompare(b.date));
  const lead = kept.find(
    ({ series }) => !!series.backdropImage && isWellKnown(series),
  );
  return kept.map((draft) =>
    draft === lead ? { ...draft, lead: true } : draft,
  );
};
