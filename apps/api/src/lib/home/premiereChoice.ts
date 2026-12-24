import type { PremiereKind, TvSeries } from '@tvseri.es/schemas';

import { mostPopularDrawable } from './weekRelease';

const MAX_ITEMS = 20;

/** Under this hardly anyone looks at it: a short row beats an obscure one */
const MIN_POPULARITY = 10;

/**
 * A series with seasons behind it and hardly a vote is obscure, however its
 * week goes: Yamishibai (63 votes) took Ahsoka's place. A new one has none yet.
 */
const MIN_RETURNING_VOTES = 100;

/**
 * Well known: TMDB popularity is a rolling score (the top series sit in the
 * hundreds), votes are lifetime attention, which a returning series keeps
 * between seasons. A new one has no votes and nobody watching yet: days before
 * it starts, Harry Potter scored 45 and most others under 5.
 */
const WELL_KNOWN = Object.freeze({
  newPopularity: 30,
  popularity: 150,
  voteCount: 3000,
});

const isWellKnown = ({
  kind,
  series: { popularity, voteCount },
}: Readonly<{ kind: PremiereKind; series: TvSeries }>) =>
  popularity >=
    (kind === 'new-series'
      ? WELL_KNOWN.newPopularity
      : WELL_KNOWN.popularity) || voteCount >= WELL_KNOWN.voteCount;

/**
 * The most popular of the window, by day (a day's own by popularity), and the
 * one that leads: the nearest well-known series with a backdrop to draw wide.
 * Popularity decides which are kept, or a busy first week fills the row.
 */
export const choosePremieres = <
  T extends Readonly<{ date: string; kind: PremiereKind; series: TvSeries }>,
>(
  drafts: ReadonlyArray<T>,
): ReadonlyArray<T & Readonly<{ lead?: true }>> => {
  const kept = [
    ...mostPopularDrawable(
      drafts.filter(
        ({ kind, series }) =>
          kind === 'new-series' || series.voteCount >= MIN_RETURNING_VOTES,
      ),
      MAX_ITEMS,
      ({ popularity, posterImage }) =>
        !!posterImage && popularity >= MIN_POPULARITY,
    ),
  ].sort((a, b) => a.date.localeCompare(b.date));
  const lead = kept.find(
    (draft) => !!draft.series.backdropImage && isWellKnown(draft),
  );
  return kept.map((draft) =>
    draft === lead ? { ...draft, lead: true } : draft,
  );
};
