import {
  AppProfileBulkInputSchema,
  type AppProfileBulkResult,
} from '@tvseri.es/schemas';

import { appRoute } from '../../../_lib/appRoute';
import { bodyOf } from '../../../_lib/input';
import { answerProfileBulk } from '../../../_lib/profile/libraryAnswer';

/** `POST /api/app/me/library/bulk`: Library multi-select bulk mutation. */
export const POST = appRoute(
  async (viewer, req): Promise<AppProfileBulkResult> => {
    return answerProfileBulk(
      viewer,
      await bodyOf(req, AppProfileBulkInputSchema),
    );
  },
);
