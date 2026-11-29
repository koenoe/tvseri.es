import { db } from './db';
import { USER_ID } from './seed';

const pad = (value: number) => String(value).padStart(2, '0');

export type StatsWatch = Readonly<{
  at: string;
  seriesId: number;
  season?: number;
  episode?: number;
  /** "I don't remember": no place on the dated index */
  dateUnknown?: true;
  provider?: string;
}>;

/** Watched items of USER_ID as the mark writes them, dated ones on gsi2 */
export const seedStatsWatched = (watches: ReadonlyArray<StatsWatch>) =>
  db.seed(
    'Watched',
    watches.map(
      ({ at, dateUnknown, episode = 1, provider, season = 1, seriesId }) => {
        const watchedAt = Date.parse(at);
        return {
          episodeNumber: episode,
          gsi1pk: `USER#${USER_ID}#SERIES#${seriesId}`,
          gsi1sk: `S${pad(season)}#E${pad(episode)}`,
          ...(!dateUnknown && {
            gsi2pk: `USER#${USER_ID}#WATCHED`,
            gsi2sk: watchedAt,
          }),
          pk: `USER#${USER_ID}`,
          posterPath: `/p${seriesId}.jpg`,
          runtime: 60,
          seasonNumber: season,
          seriesId,
          sk: `SERIES#${seriesId}#S${pad(season)}#E${pad(episode)}`,
          slug: `show-${seriesId}`,
          title: `Show ${seriesId}`,
          userId: USER_ID,
          watchedAt,
          ...(dateUnknown && { dateUnknown }),
          ...(provider && { watchProviderName: provider }),
        };
      },
    ),
  );
