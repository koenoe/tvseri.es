import type { AppPersonMe } from '@tvseri.es/schemas';

import { appRoute } from '../../../_lib/appRoute';
import { personFor } from '../../../_lib/person/personFor';
import { answerPersonMe } from '../../../_lib/person/personMe';

type Context = Readonly<{ params: Promise<{ id: string }> }>;

/** The viewer's parts of the person page: the watched line and the marks */
export const GET = appRoute(
  async (viewer, _req, { params }: Context): Promise<AppPersonMe> =>
    answerPersonMe(viewer, await personFor((await params).id)),
);
