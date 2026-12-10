import type { AppSettingsCounts } from '@tvseri.es/schemas';

import {
  loadFirstMarkYear,
  loadRuntimeMinutes,
  loadSettingsCounts,
} from '@/lib/profile/settingsCounts';

import { appRoute } from '../../_lib/appRoute';

/**
 * `GET /api/app/me/counts`: the numbers the web's Settings reads (the
 * hero's watched series, Your data's tiles), never kept anywhere shared:
 * a new mark shows at once. Each read fails on its own, to null.
 */
export const GET = appRoute(async (viewer): Promise<AppSettingsCounts> => {
  const [counts, minutes, firstMarkYear] = await Promise.all([
    loadSettingsCounts(viewer.id),
    loadRuntimeMinutes(viewer.id),
    loadFirstMarkYear(viewer.id),
  ]);
  return {
    episodes: counts.episodes,
    firstMarkYear,
    hours: minutes === null ? null : Math.round(minutes / 60),
    series: counts.shows,
  };
});
