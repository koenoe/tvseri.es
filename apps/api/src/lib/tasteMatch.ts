import type {
  LibraryIds,
  SeriesFacts,
  SharedShow,
  TasteIds,
  TasteLevel,
  TasteShow,
} from '@tvseri.es/schemas';
import { buildPosterImageUrl } from '@tvseri.es/utils';

import { seasonCountAt } from '@/lib/seriesFacts/aired';

/** Under this many shared shows there is no level yet */
const MIN_SHARED = 5;

type SharedRelation = SharedShow['relation'];

/**
 * A shared show's weight: both favourited = both stopped (quitting the same
 * show is rarer than finishing it, and says more about taste) > both
 * finished > anything else shared (both watching)
 */
const WEIGHTS: Readonly<Record<SharedRelation, number>> = {
  'both-favourite': 3,
  'both-finished': 2,
  'both-stopped': 3,
  'both-watching': 1,
};

/** Strongest first, a stop after a favourite of the same weight */
const RANK: ReadonlyArray<SharedRelation> = [
  'both-favourite',
  'both-stopped',
  'both-finished',
  'both-watching',
];

/** The product's six fixed thresholds: the score a level starts at */
const LEVELS: ReadonlyArray<Readonly<{ level: TasteLevel; from: number }>> = [
  { from: 80, level: 'super' },
  { from: 55, level: 'very-high' },
  { from: 35, level: 'high' },
  { from: 20, level: 'medium' },
  { from: 10, level: 'low' },
  { from: 0, level: 'very-low' },
];

type Taste = Readonly<{
  level: TasteLevel | null;
  score: number;
  sharedCount: number;
  /** Strongest first, then by id: the same for both sides of the pair */
  sharedShowIds: ReadonlyArray<number>;
  /** The same shows with what the two have in common */
  sharedShows: ReadonlyArray<
    Readonly<{ id: number; relation: SharedRelation }>
  >;
}>;

const inLibrary = (ids: LibraryIds) =>
  new Set([...ids.watched, ...ids.inProgress, ...ids.favorites]);

/**
 * What two people have in common on one show, first match wins; null when
 * one stopped it and the other didn't: a disagreement is no agreement,
 * neither scored nor shared (never negative, so one show can't knock a
 * pair down a level)
 */
const relationOf = (
  id: number,
  a: Readonly<
    Record<'favorites' | 'finished' | 'stopped', ReadonlySet<number>>
  >,
  b: Readonly<
    Record<'favorites' | 'finished' | 'stopped', ReadonlySet<number>>
  >,
): SharedRelation | null => {
  if (a.favorites.has(id) && b.favorites.has(id)) return 'both-favourite';
  const stoppedA = a.stopped.has(id);
  if (stoppedA !== b.stopped.has(id)) return null;
  if (stoppedA) return 'both-stopped';
  if (a.finished.has(id) && b.finished.has(id)) return 'both-finished';
  return 'both-watching';
};

const setsOf = (ids: TasteIds) => ({
  favorites: new Set(ids.favorites),
  finished: new Set(ids.watched),
  stopped: new Set(ids.stopped),
});

/**
 * How much two libraries overlap. Symmetric: `taste(a, b)` equals
 * `taste(b, a)`. Weighs favourites, shared stops and finished shows, not
 * volume alone; a show only one of them stopped isn't shared.
 */
export const computeTaste = (a: TasteIds, b: TasteIds): Taste => {
  const libraryB = inLibrary(b);
  const setsA = setsOf(a);
  const setsB = setsOf(b);

  const shared = [...inLibrary(a)]
    .filter((id) => libraryB.has(id))
    .flatMap((id) => {
      const relation = relationOf(id, setsA, setsB);
      return relation ? [{ id, relation, weight: WEIGHTS[relation] }] : [];
    })
    .sort(
      (x, y) =>
        RANK.indexOf(x.relation) - RANK.indexOf(y.relation) || x.id - y.id,
    );

  const score = shared.reduce((sum, show) => sum + show.weight, 0);
  const level =
    shared.length < MIN_SHARED
      ? null
      : (LEVELS.find((candidate) => score >= candidate.from) ?? null);

  return {
    level: level?.level ?? null,
    score,
    sharedCount: shared.length,
    sharedShowIds: shared.map((show) => show.id),
    sharedShows: shared.map(({ id, relation }) => ({ id, relation })),
  };
};

type Ranked = Readonly<{
  level: TasteLevel | null;
  score: number;
  username: string;
}>;

/**
 * Closest taste match first: by score, then username; "No level yet"
 * (under 5 shared) after every level. The Circle page's order and Your
 * circle's on the show page.
 */
export const byClosestMatch = (a: Ranked, b: Ranked): number =>
  Number(a.level === null) - Number(b.level === null) ||
  b.score - a.score ||
  a.username.localeCompare(b.username);

type NewToViewerPick = Readonly<{
  id: number;
  reason: NonNullable<TasteShow['reason']>;
}>;

/**
 * Shows in the owner's library that are in none of the viewer's lists (the
 * watchlist included), with why the owner has them: favourites first, then
 * finished, then the ones the owner is watching (not stopped).
 */
export const newToViewerPicks = (
  viewer: LibraryIds,
  owner: LibraryIds,
): NewToViewerPick[] => {
  const seen = new Set([
    ...viewer.watched,
    ...viewer.inProgress,
    ...viewer.favorites,
    ...viewer.watchlist,
  ]);
  const picks: NewToViewerPick[] = [];
  const add = (
    ids: ReadonlyArray<number>,
    reason: NewToViewerPick['reason'],
  ) => {
    for (const id of ids) {
      if (!seen.has(id)) {
        seen.add(id);
        picks.push({ id, reason });
      }
    }
  };
  add(owner.favorites, 'favourite');
  add(owner.watched, 'finished');
  // a show they stopped is no show they are watching
  const stopped = new Set(owner.stopped ?? []);
  add(
    owner.inProgress.filter((id) => !stopped.has(id)),
    'watching',
  );
  return picks;
};

/** Shows `owner` favourited or finished that are in none of the viewer's lists */
export const newToViewer = (viewer: LibraryIds, owner: LibraryIds) =>
  newToViewerPicks(viewer, owner)
    .filter((pick) => pick.reason !== 'watching')
    .map((pick) => pick.id);

/**
 * A shared show's own facts for its You both watch row (first air year,
 * season count, first genre), from the facts the match already holds;
 * each left out when unknown.
 */
export const sharedShowLine = (
  facts: SeriesFacts,
): Pick<SharedShow, 'genreId' | 'seasonCount' | 'year'> => {
  const year = Number.parseInt(facts.firstAirDate.slice(0, 4), 10);
  const [genreId] = facts.genreIds;
  const seasonCount = seasonCountAt(facts, Date.now());
  return {
    ...(genreId === undefined ? {} : { genreId }),
    ...(seasonCount > 0 ? { seasonCount } : {}),
    ...(Number.isNaN(year) ? {} : { year }),
  };
};

/** A show as the match card, the picks and the circle name it; null when TMDB doesn't know it */
export const toTasteShow = (
  id: number,
  facts: SeriesFacts | undefined,
): TasteShow | null =>
  facts
    ? {
        id,
        posterImage: facts.posterPath
          ? buildPosterImageUrl(facts.posterPath)
          : '',
        slug: facts.slug,
        title: facts.title,
      }
    : null;
