import { privateJson } from '@/app/api/_lib/answers';
import { readSetup } from '@/lib/welcome/account';
import { setupAnswer } from '@/lib/welcome/setup';
import { setupHintOf } from '@/lib/welcome/setupHint';

import { ownPagesRoute } from '../../handlers';

/**
 * `GET /api/me/setup`: Finish setting up as the browser's hint keeps it
 * (`setupHintOf`), `setup: null` once the server hides it. The welcome reads it as
 * its last step opens, so Home's first frame after it holds the card the
 * server will draw (`persistSetupHint`).
 */
export const GET = ownPagesRoute(async (viewer) =>
  privateJson({
    setup: setupHintOf(setupAnswer(await readSetup(viewer.accessToken))),
  }),
);
