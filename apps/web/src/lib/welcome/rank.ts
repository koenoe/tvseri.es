import { mergeLists } from './merge';

/** Minimal candidate shape for ranking welcome picks and the opening hero */
export type RankableCandidate = Readonly<{
  backdrop: string | null;
  hasAired: boolean;
  id: number;
  subline: string | null;
}>;

/**
 * Picks today's top series for the Welcome opening backdrop and pill.
 *
 * Always chooses from currently trending / popular-this-month series (`hot`) so
 * the opening hero stays relevant and changes often — never raw TMDB discover's
 * all-time procedural #1 (e.g. Law & Order). When the member has picked
 * services, prefers the first hot series available on those services; if none
 * match, falls back to the overall #1 hot series.
 */
export function pickWelcomeTop<T extends RankableCandidate>({
  hot,
  mine,
}: Readonly<{
  hot: ReadonlyArray<T>;
  mine: ReadonlyArray<T>;
}>): Readonly<{ candidate: T; onServices: boolean }> | null {
  if (mine.length > 0) {
    const mineIds = new Set(mine.map((candidate) => candidate.id));
    const onMine = hot.find(
      (candidate) =>
        candidate.backdrop && candidate.hasAired && mineIds.has(candidate.id),
    );
    if (onMine) {
      return { candidate: onMine, onServices: true };
    }
  }
  const fallback =
    hot.find((candidate) => candidate.backdrop && candidate.hasAired) ??
    hot.find((candidate) => candidate.backdrop);
  return fallback ? { candidate: fallback, onServices: false } : null;
}

/**
 * Orders the "What are you watching?" grid: currently trending & popular series
 * that stream on the member's picked services come first (keeping their service
 * subline), then the rest of their services' catalogues, then the remaining
 * trending & popular series.
 */
export function orderWatchingCandidates<T extends RankableCandidate>({
  hot,
  mine,
}: Readonly<{
  hot: ReadonlyArray<T>;
  mine: ReadonlyArray<T>;
}>): ReadonlyArray<T> {
  if (mine.length === 0) {
    return mergeLists([hot]);
  }
  const serviceById = new Map<number, string | null>();
  for (const candidate of mine) {
    if (!serviceById.has(candidate.id)) {
      serviceById.set(candidate.id, candidate.subline);
    }
  }
  const hotOnMine: T[] = [];
  const hotRest: T[] = [];
  for (const candidate of hot) {
    if (serviceById.has(candidate.id)) {
      hotOnMine.push({
        ...candidate,
        subline: serviceById.get(candidate.id) ?? candidate.subline,
      });
    } else {
      hotRest.push(candidate);
    }
  }
  const hotOnMineIds = new Set(hotOnMine.map((candidate) => candidate.id));
  const mineRest = mine.filter((candidate) => !hotOnMineIds.has(candidate.id));
  return mergeLists([[...hotOnMine, ...mineRest, ...hotRest]]);
}
