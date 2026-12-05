import type { SeriesFacts, TvSeries } from '@tvseri.es/schemas';

import { airedEpisodesAt } from '@/lib/seriesFacts/aired';
import type { PlacementSeries, Plan } from './writes';

/** What placing a show reads from its stored facts (the same aired rule) */
export const fromFacts = (facts: SeriesFacts): PlacementSeries => {
  const aired = airedEpisodesAt(facts, Date.now());
  return {
    id: facts.id,
    nextEpisodeToAir: facts.nextEpisodeToAir,
    numberOfAiredEpisodes: aired.total,
    posterPath: facts.posterPath ?? '',
    seasons: facts.seasons.map((season) => ({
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
