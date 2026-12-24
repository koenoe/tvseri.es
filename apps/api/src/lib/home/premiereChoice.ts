import type { PremiereKind, TvSeries } from '@tvseri.es/schemas';

const MAX_ITEMS = 20;

/** Under this hardly anyone looks at it: a short row beats an obscure one */
const MIN_POPULARITY = 10;

/**
 * A series with seasons behind it and hardly a vote is obscure, however its
 * week goes: Yamishibai (63 votes) took Ahsoka's place. A new one has none yet.
 */
const MIN_RETURNING_VOTES = 100;

type Premiere = Readonly<{ kind: PremiereKind; series: TvSeries }>;

const canBeDrawn = ({ kind, series }: Premiere) =>
  !!series.posterImage &&
  series.popularity >= MIN_POPULARITY &&
  (kind === 'new-series' || series.voteCount >= MIN_RETURNING_VOTES);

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

/**
 * How well known, 1 being well known: the stronger of its two shares.
 * Popularity alone gave a quiz with a good week the place of 3 Body Problem;
 * a sum would put two halves above a series everyone knows.
 */
const renown = ({ kind, series: { popularity, voteCount } }: Premiere) =>
  Math.max(
    popularity /
      (kind === 'new-series'
        ? WELL_KNOWN.newPopularity
        : WELL_KNOWN.popularity),
    voteCount / WELL_KNOWN.voteCount,
  );

/** The `limit` best known of those a ticket can be drawn for, best known first */
export const bestKnown = <T extends Premiere>(
  premieres: ReadonlyArray<T>,
  limit: number,
): ReadonlyArray<T> =>
  premieres
    .filter(canBeDrawn)
    .sort((a, b) => renown(b) - renown(a))
    .slice(0, limit);

/**
 * The best known of the window, by day (a day's own best known first), and the
 * one that leads: the nearest well-known series with a backdrop to draw wide.
 */
export const choosePremieres = <
  T extends Premiere & Readonly<{ date: string }>,
>(
  drafts: ReadonlyArray<T>,
): ReadonlyArray<T & Readonly<{ lead?: true }>> => {
  const kept = [...bestKnown(drafts, MAX_ITEMS)].sort((a, b) =>
    a.date.localeCompare(b.date),
  );
  const lead = kept.find(
    (draft) => !!draft.series.backdropImage && renown(draft) >= 1,
  );
  return kept.map((draft) =>
    draft === lead ? { ...draft, lead: true } : draft,
  );
};
