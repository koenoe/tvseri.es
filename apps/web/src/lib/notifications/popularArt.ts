import 'server-only';

import type { NotificationSettings } from '@tvseri.es/schemas';

import { loadTopRatedOrNull } from '@/lib/series/topRated';
import { loadTrendingOrNull } from '@/lib/series/trending';

type Art = NotificationSettings['art'];

/** As many as a member's own (`AppNotificationPicture`'s most) */
const SHOWN = 2;

const followed = async (): Promise<Art['followed']> =>
  ((await loadTrendingOrNull()) ?? [])
    .flatMap(({ backdropImage, posterImage }) =>
      backdropImage && posterImage ? [{ backdropImage, posterImage }] : [],
    )
    .slice(0, SHOWN);

const finished = async (): Promise<Art['finished']> =>
  ((await loadTopRatedOrNull()) ?? [])
    .map(({ posterImage }) => posterImage)
    .filter(Boolean)
    .slice(0, SHOWN);

/**
 * Popular series for the rows a member has none of their own for, from the
 * lists Finish setting up's pictures come from. Read only where one is missing.
 */
export const loadPopularArt = async ({
  art,
  next,
}: Pick<NotificationSettings, 'art' | 'next'>): Promise<Art> => {
  const isMissing = {
    finished: !next.finished && art.finished.length === 0,
    followed: !(next.episodes && next.seasons) && art.followed.length === 0,
  };
  const [popularFinished, popularFollowed] = await Promise.all([
    isMissing.finished ? finished() : [],
    isMissing.followed ? followed() : [],
  ]);
  return { finished: popularFinished, followed: popularFollowed };
};
