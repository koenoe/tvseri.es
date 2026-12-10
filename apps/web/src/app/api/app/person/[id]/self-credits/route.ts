import type { AppPersonSelfCredits } from '@tvseri.es/schemas';

import { ApiError } from '@/lib/api/client';
import { isUnavailable } from '@/lib/cache/unavailable';
import { loadShowsView } from '@/lib/person/loaders';

import { publicAppRoute } from '../../../_lib/appRoute';
import { personFor } from '../../../_lib/person/personFor';
import { appShowRow } from '../../../_lib/person/personPage';

type Context = Readonly<{ params: Promise<{ id: string }> }>;

/**
 * "As himself": the folded talk shows, award shows and documentaries, read
 * when the fold opens (as the web's `/api/person/:id/self-credits`)
 */
export const GET = publicAppRoute(
  'medium',
  async (_req, { params }: Context): Promise<AppPersonSelfCredits> => {
    const person = await personFor((await params).id);
    const view = await loadShowsView(person.id, person.gender);
    if (isUnavailable(view)) {
      throw new ApiError(503, 'Unavailable');
    }
    return {
      label: view?.selfLabel ?? '',
      rows: (view?.self ?? []).map(appShowRow),
    };
  },
);
