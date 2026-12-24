import { cacheControlHeader } from '@tvseri.es/constants';
import type { AppProfileStats } from '@tvseri.es/schemas';

import { publicAppRoute } from '../../../../_lib/appRoute';
import { answerProfileStats } from '../../../../_lib/profile/statsAnswer';

type Context = Readonly<{
  params: Promise<{ username: string; year: string }>;
}>;

const STATS_CACHE = {
  current: cacheControlHeader('statsCurrent', { scope: 'cdn' }),
  // a day stale at most, as the share card: no tag reaches the CDN's copy
  // when the account goes (`revalidateUser.ts`)
  past: cacheControlHeader('statsCard', { scope: 'cdn' }),
} as const;

const statsLife = (data: AppProfileStats) =>
  data.isCurrentYear ? STATS_CACHE.current : STATS_CACHE.past;

/**
 * `GET /api/app/u/[username]/stats/[year]`: public yearly Stats page (works
 * signed out, CDN-cached by year state).
 */
export const GET = publicAppRoute(
  statsLife,
  async (_req, { params }: Context): Promise<AppProfileStats> => {
    const { username, year } = await params;
    return answerProfileStats(username, year);
  },
);
