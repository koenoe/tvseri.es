import 'server-only';

import type { AppProfileOverview } from '@tvseri.es/schemas';
import { yearWeekIndex } from '@tvseri.es/utils';
import { isUnavailable } from '@/lib/cache/unavailable';
import { sentenceText, yearSoFarSentence } from '@/lib/stats/sentence';
import { loadYearSoFar } from '@/lib/stats/yearSoFar';

/** The year so far; null when its stats did not load */
export async function yearSoFarLane(
  userId: string,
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
  return {
    currentWeekIndex,
    hasEpisodes,
    sentence: hasEpisodes ? sentenceText(yearSoFarSentence(data)) : null,
    weeks,
    year,
  };
}
