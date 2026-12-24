import type { NewRelease, SeriesFacts, TvSeries } from '@tvseri.es/schemas';
import { airedEpisodesAt, isServiceNetwork } from '@tvseri.es/utils';

/** A tile is the backdrop with the poster on it */
export const isDrawable = (series: TvSeries) =>
  !!series.backdropImage && !!series.posterImage;

/**
 * The `limit` most popular that can be drawn, by what the row draws (`canDraw`):
 * the others go before the cut
 */
export const mostPopularDrawable = <T extends Readonly<{ series: TvSeries }>>(
  drafts: ReadonlyArray<T>,
  limit: number,
  canDraw: (series: TvSeries) => boolean = isDrawable,
): ReadonlyArray<T> =>
  drafts
    .filter(({ series }) => canDraw(series))
    .sort((a, b) => b.series.popularity - a.series.popularity)
    .slice(0, limit);

/** What you can watch on a service first; the order it came in, in each part */
export const servicesFirst = <T extends Pick<NewRelease, 'network'>>(
  releases: ReadonlyArray<T>,
): ReadonlyArray<T> => {
  const isOnService = ({ network }: T) =>
    network !== undefined && isServiceNetwork(network);
  return [
    ...releases.filter(isOnService),
    ...releases.filter((release) => !isOnService(release)),
  ];
};

/**
 * How much of a season is out at `now`, by the one aired rule. Undefined
 * unless TMDB's last episode is one of the season's: without it the rule can
 * only guess at a season that has just started.
 */
export const episodesOut = (
  facts: Parameters<typeof airedEpisodesAt>[0],
  seasonNumber: number,
  now: number,
): NewRelease['episodes'] => {
  const total = facts.seasons.find(
    (season) => season.seasonNumber === seasonNumber,
  )?.episodeCount;
  if (!total || facts.lastEpisodeToAir?.seasonNumber !== seasonNumber) {
    return undefined;
  }
  const out = airedEpisodesAt(facts, now).bySeason[seasonNumber];
  return out ? { out, total } : undefined;
};

type ReleaseFacts = Pick<
  SeriesFacts,
  'lastEpisodeToAir' | 'networks' | 'nextEpisodeToAir' | 'seasons' | 'status'
>;

/** What a tile says beside the genre; a fact we don't have is left out */
export const releaseFacts = (
  facts: ReleaseFacts | undefined,
  seasonNumber: number,
  now: number,
): Pick<NewRelease, 'episodes' | 'network'> => {
  const episodes = facts && episodesOut(facts, seasonNumber, now);
  const network = facts?.networks[0]?.name;
  return { ...(episodes && { episodes }), ...(network && { network }) };
};
