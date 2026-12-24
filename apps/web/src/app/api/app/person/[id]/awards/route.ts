import type { AppPersonAwards } from '@tvseri.es/schemas';
import { upperFirst } from '@tvseri.es/utils';

import { isTmdbId } from '@/app/api/handlers';
import { ApiError } from '@/lib/api/client';
import { isUnavailable } from '@/lib/cache/unavailable';
import { awardCountLine, awardLists } from '@/lib/person/awards';
import { loadFamilyAndAwards } from '@/lib/person/loaders';

import { CACHE_HEADERS } from '../../../../cacheHeaders';
import { publicAppRoute } from '../../../_lib/appRoute';
import { personFor } from '../../../_lib/person/personFor';

type Context = Readonly<{ params: Promise<{ id: string }> }>;

const appAward = (
  item: Readonly<{ award: string; work?: string; year?: number }>,
) => ({
  award: upperFirst(item.award),
  work: item.work ?? '',
  year: item.year ? String(item.year) : '',
});

/** Short while Wikidata knows no awards yet, so the first ones show soon */
const awardsLife = ({ nominated, won }: AppPersonAwards) =>
  won.length > 0 || nominated.length > 0
    ? CACHE_HEADERS.medium
    : CACHE_HEADERS.short;

/**
 * The awards sheet, read when it opens (as the web's
 * `/api/person/:id/awards`): wins, then nominations. Wikidata down is a
 * failed read; the CDN keeps the answer as the web's route does.
 */
export const GET = publicAppRoute(
  awardsLife,
  async (_req, { params }: Context): Promise<AppPersonAwards> => {
    const { id } = await params;
    const [, data] = await Promise.all([
      personFor(id),
      isTmdbId(id) ? loadFamilyAndAwards(Number(id)) : null,
    ]);
    if (isUnavailable(data)) {
      throw new ApiError(503, 'Unavailable');
    }
    const { nominated, won } = awardLists(data?.awards?.items ?? []);
    return {
      counts: awardCountLine(won.length, nominated.length),
      nominated: nominated.map(appAward),
      won: won.map(appAward),
    };
  },
);
