import type { AppLandingMore } from '@tvseri.es/schemas';

import { publicAppRoute } from '../../../../_lib/appRoute';
import { landingMoreAnswer } from '../../../../_lib/discover/landingMore';

type Context = Readonly<{ params: Promise<{ kind: string; slug: string }> }>;

/**
 * `?cursor=2`: a length's grid read on, the same for everyone. `medium`,
 * the life of the lists it pages through; the query is part of the CDN's
 * key.
 */
export const GET = publicAppRoute(
  'medium',
  async (req, { params }: Context): Promise<AppLandingMore | Response> => {
    const { kind, slug } = await params;
    return landingMoreAnswer(
      kind,
      slug,
      req.nextUrl.searchParams.get('cursor') ?? '',
    );
  },
);
