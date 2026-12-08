import type { AppProfileLedger } from '@tvseri.es/schemas';

import { appRoute } from '../../../_lib/appRoute';
import { answerProfileLedger } from '../../../_lib/profile/ledgerAnswer';

type Context = Readonly<{ params: Promise<{ id: string }> }>;

/** `GET /api/app/me/ledger/[id]`: Season ledger gap detail for one series. */
export const GET = appRoute(
  async (viewer, _req, { params }: Context): Promise<AppProfileLedger> =>
    answerProfileLedger(viewer, (await params).id),
);
