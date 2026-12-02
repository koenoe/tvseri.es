import type { SeriesFacts } from '@tvseri.es/schemas';
import { type BingeDay, bingeDayOf } from '@tvseri.es/utils';

import { seasonEpisodes } from '@/lib/seasonEpisodes';
import { orLeaveOut } from '@/utils/orLeaveOut';

/**
 * A season's binge day (`bingeDayOf`) from its episodes, read through the
 * shared season cache; undefined when the read fails (the caller goes on
 * without it)
 */
export const readBingeDay = async (
  facts: Pick<SeriesFacts, 'id' | 'status'>,
  season: number,
): Promise<BingeDay | null | undefined> => {
  const episodes = (
    await orLeaveOut('Binge day: season', () =>
      seasonEpisodes(facts.id, [season]),
    )
  )?.get(season);
  return episodes ? bingeDayOf(episodes, facts) : undefined;
};
