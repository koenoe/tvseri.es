import type { AppPersonPage } from '@tvseri.es/schemas';

import { publicAppRoute } from '../../_lib/appRoute';
import { personFor } from '../../_lib/person/personFor';
import { toAppPersonPage } from '../../_lib/person/personPage';

type Context = Readonly<{ params: Promise<{ id: string }> }>;

/**
 * The person page as it is for everyone (the viewer's parts are
 * `/person/:id/me`): the same for everyone, kept by the CDN for the
 * `short` life (the outage life when a section's read failed:
 * `toAppPersonPage`).
 */
export const GET = publicAppRoute(
  'short',
  async (_req, { params }: Context): Promise<AppPersonPage> =>
    toAppPersonPage(await personFor((await params).id)),
);
