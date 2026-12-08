import {
  AppProfileBulkInputSchema,
  type AppProfileBulkResult,
} from '@tvseri.es/schemas';
import * as v from 'valibot';

import { appError, appRoute } from '../../../_lib/appRoute';
import { answerProfileBulk } from '../../../_lib/profile/libraryAnswer';

/** `POST /api/app/me/library/bulk`: Library multi-select bulk mutation. */
export const POST = appRoute(
  async (viewer, req): Promise<AppProfileBulkResult | Response> => {
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return appError('InvalidRequest', 400);
    }
    const parsed = v.safeParse(AppProfileBulkInputSchema, body);
    if (!parsed.success) {
      return appError('InvalidRequest', 400);
    }
    return answerProfileBulk(viewer, parsed.output);
  },
);
