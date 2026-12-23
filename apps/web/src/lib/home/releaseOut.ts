import type { NewRelease } from '@tvseri.es/schemas';

/**
 * New this week's last fact: how much of a new series is out ("2 of 8 out",
 * "All 8 out"), or which season a series returned with; '' when it isn't
 * known (a `MetaItem` with '' draws nothing). The app's answer carries it.
 */
export const releaseOut = ({
  episodes,
  seasonNumber,
}: Pick<NewRelease, 'episodes' | 'seasonNumber'>): string => {
  if (seasonNumber > 1) {
    return `Season ${seasonNumber}`;
  }
  if (!episodes || episodes.total === 1) {
    return '';
  }
  const { out, total } = episodes;
  return out >= total ? `All ${total} out` : `${out} of ${total} out`;
};
