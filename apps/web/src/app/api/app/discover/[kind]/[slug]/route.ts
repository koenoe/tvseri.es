import type { AppLanding } from '@tvseri.es/schemas';

import { publicAppRoute } from '../../../_lib/appRoute';
import {
  landingAnswer,
  landingLife,
} from '../../../_lib/discover/landingAnswer';

type Context = Readonly<{ params: Promise<{ kind: string; slug: string }> }>;

/**
 * A Discover landing (`/genre/crime`) as the web draws it, the same for
 * everyone: kept by the CDN for the shortest life of its reads
 * (`landingLife`), the outage life when a part of it couldn't be read
 */
export const GET = publicAppRoute(
  landingLife,
  async (_req, { params }: Context): Promise<AppLanding> => {
    const { kind, slug } = await params;
    return landingAnswer(kind, slug);
  },
);
