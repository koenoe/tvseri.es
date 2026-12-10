import type { AppPersonAwards } from '@tvseri.es/schemas';
import { upperFirst } from '@tvseri.es/utils';

import { ApiError } from '@/lib/api/client';
import { isUnavailable } from '@/lib/cache/unavailable';
import { awardCountLine, awardLists, awardsTitle } from '@/lib/person/awards';
import { loadFamilyAndAwards } from '@/lib/person/loaders';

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

/**
 * The awards sheet, read when it opens (as the web's
 * `/api/person/:id/awards`): wins, then nominations. Wikidata down is a
 * failed read; the CDN keeps the answer as the web's route does.
 */
export const GET = publicAppRoute(
  'medium',
  async (_req, { params }: Context): Promise<AppPersonAwards> => {
    const person = await personFor((await params).id);
    const data = await loadFamilyAndAwards(person.id);
    if (isUnavailable(data)) {
      throw new ApiError(503, 'Unavailable');
    }
    const { nominated, won } = awardLists(data.awards?.items ?? []);
    return {
      counts: awardCountLine(won.length, nominated.length),
      nominated: nominated.map(appAward),
      title: awardsTitle(person.name),
      won: won.map(appAward),
    };
  },
);
