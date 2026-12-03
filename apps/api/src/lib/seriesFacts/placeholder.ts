import type { SeriesFacts } from '@tvseri.es/schemas';
import { isPlaceholderSeason } from '@tvseri.es/utils';

/**
 * Is a season of these facts a placeholder (`isPlaceholderSeason`), given
 * the aired count per season: TMDB's next episode to air is the one episode
 * date the facts carry beside the season's own.
 */
export const isPlaceholderIn =
  (
    facts: Pick<SeriesFacts, 'nextEpisodeToAir'>,
    aired: Readonly<Record<number, number>>,
  ) =>
  (season: Pick<SeriesFacts['seasons'][number], 'airDate' | 'seasonNumber'>) =>
    isPlaceholderSeason({
      airDate: season.airDate,
      aired: aired[season.seasonNumber] ?? 0,
      hasDatedEpisode:
        Boolean(facts.nextEpisodeToAir?.airDate) &&
        facts.nextEpisodeToAir?.seasonNumber === season.seasonNumber,
      seasonNumber: season.seasonNumber,
    });
