import type { AppWelcomeStates } from '@tvseri.es/schemas';

import {
  readWelcomeStates,
  WelcomeStatesQuerySchema,
} from '@/lib/welcome/states';

import { appRoute } from '../../_lib/appRoute';
import { valid } from '../../_lib/input';

/**
 * `GET /api/app/welcome/states?ids=`: the viewer's layer over the public
 * suggestions, each tile's worded state, one per id in the asked order
 */
export const GET = appRoute(async (viewer, req): Promise<AppWelcomeStates> => {
  const { ids } = valid(WelcomeStatesQuerySchema, {
    ids: req.nextUrl.searchParams.get('ids') ?? '',
  });
  return readWelcomeStates(viewer.accessToken, ids);
});
