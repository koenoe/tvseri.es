import type { AppWelcomeStates } from '@tvseri.es/schemas';
import * as v from 'valibot';

import {
  readWelcomeStates,
  WelcomeStatesQuerySchema,
} from '@/lib/welcome/states';

import { appError, appRoute } from '../../_lib/appRoute';

/**
 * `GET /api/app/welcome/states?ids=`: the viewer's layer over the public
 * suggestions, each tile's worded state, one per id in the asked order (a
 * failed read leaves them unpicked)
 */
export const GET = appRoute(
  async (viewer, req): Promise<AppWelcomeStates | Response> => {
    const query = v.safeParse(WelcomeStatesQuerySchema, {
      ids: req.nextUrl.searchParams.get('ids') ?? '',
    });
    if (!query.success) {
      return appError('InvalidRequest', 400);
    }
    return readWelcomeStates(viewer.accessToken, query.output.ids);
  },
);
