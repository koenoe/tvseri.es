import type { AppLandingIndex } from '@tvseri.es/schemas';

import { publicAppRoute } from '../../_lib/appRoute';
import { indexAnswer } from '../../_lib/discover/indexAnswer';

type Context = Readonly<{ params: Promise<{ kind: string }> }>;

/**
 * A kind's index (`/country`), the same for everyone. `medium`: the
 * countries' and languages' chips are cut by their landing counts
 * (`medium`); networks and decades change only with a deploy.
 */
export const GET = publicAppRoute(
  'medium',
  async (_req, { params }: Context): Promise<AppLandingIndex> => {
    const { kind } = await params;
    return indexAnswer(kind);
  },
);
