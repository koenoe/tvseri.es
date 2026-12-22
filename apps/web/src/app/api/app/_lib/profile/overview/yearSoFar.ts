import 'server-only';

import type { AppProfileOverview } from '@tvseri.es/schemas';
import { yearWeekIndex } from '@tvseri.es/utils';
import { isUnavailable } from '@/lib/cache/unavailable';
import { sentenceText, yearSentence } from '@/lib/stats/sentence';
import { loadYearSoFar } from '@/lib/stats/yearSoFar';

/** The year so far; null when its stats did not load */
export async function yearSoFarLane(
  userId: string,
  username: string,
  createdAt: string,
  now: number,
): Promise<AppProfileOverview['yearSoFar']> {
  const year = new Date(now).getUTCFullYear();
  const data = await loadYearSoFar(userId, year);
  if (isUnavailable(data)) {
    return null;
  }
  const hasEpisodes = data.episodes > 0;
  const currentWeekIndex = yearWeekIndex(now, year);
  const weeks = Array.from(
    { length: currentWeekIndex + 1 },
    (_, i) => data.weeks[i] ?? 0,
  );
  const joinedYear = new Date(createdAt).getUTCFullYear() || year;
  const sentence = hasEpisodes
    ? sentenceText(
        yearSentence({
          genres: data.genres,
          joinedYear,
          longestStreakYet: false,
          provider: data.provider,
          state: 'current',
          summary: {
            current: {
              avgPerDay: 0,
              episodeCount: data.episodes,
              longestStreak: 0,
              seriesCount: data.series,
              totalRuntime: data.runtime,
            },
            previous: {
              avgPerDay: 0,
              episodeCount: 0,
              longestStreak: 0,
              seriesCount: 0,
              totalRuntime: 0,
            },
          },
          username,
          year,
        }),
      )
    : null;
  return {
    currentWeekIndex,
    hasEpisodes,
    sentence,
    weeks,
    year,
  };
}
