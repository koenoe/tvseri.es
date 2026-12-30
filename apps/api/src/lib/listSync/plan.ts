import type { SeriesFacts, TvSeries } from '@tvseri.es/schemas';
import { airedEpisodesAt, isOver } from '@tvseri.es/utils';

import type { SeriesWatchSummary } from '@/lib/db/watched';
import { decideListState } from './state';
import { listPlaceOf, type PlacementSeries, type Plan } from './writes';

/**
 * A show's plan from what its writer read, through the one rule
 * (`decideListState`): no IO, so every writer plans alike. Null without its
 * seasons: the aired episodes are unknown, so nothing is placed.
 */
export const planOf = ({
  skipped,
  tvSeries,
  watched,
}: Readonly<{
  tvSeries: PlacementSeries;
  watched: SeriesWatchSummary;
  skipped: ReadonlyArray<string>;
}>): Plan | null =>
  tvSeries.seasons
    ? {
        lastWatchedAt: listPlaceOf(watched.items),
        over: isOver(tvSeries),
        regularCount: watched.regularCount,
        state: decideListState({
          seasons: tvSeries.seasons,
          skipped,
          watched: watched.regularCodes,
        }),
        tvSeries,
      }
    : null;

/** What placing a show reads from its stored facts (the same aired rule) */
export const fromFacts = (facts: SeriesFacts, now: number): PlacementSeries => {
  const aired = airedEpisodesAt(facts, now);
  return {
    id: facts.id,
    nextEpisodeToAir: facts.nextEpisodeToAir,
    numberOfAiredEpisodes: aired.total,
    posterPath: facts.posterPath ?? '',
    seasons: facts.seasons.map((season) => ({
      episodeNumbers: season.episodeNumbers,
      firstEpisodeNumber: season.firstEpisodeNumber,
      numberOfAiredEpisodes: aired.bySeason[season.seasonNumber] ?? 0,
      seasonNumber: season.seasonNumber,
    })),
    slug: facts.slug,
    status: facts.status as TvSeries['status'],
    title: facts.title,
  };
};

/**
 * A plan that can't place the show: regular episodes watched, but TMDB lists
 * nothing aired (its premiere day, inside the air-date margin, or a TMDB
 * glitch). Taking the show out of its lists and back onto the watchlist
 * would undo the user's watching: every writer leaves its lists as they are
 * and only parks its watchlist entry (it is being watched); a later sync
 * places it.
 */
export const cannotPlace = (plan: Plan) =>
  plan.state === 'none' && plan.regularCount > 0;
