import { APP_CONFIG_DEFAULTS } from '@tvseri.es/schemas';

import type { StubRoute } from '../types';

/**
 * `GET /config`: the native apps' config record as an unedited production
 * answers it (the code defaults), read by `/api/app/*`'s build gate
 */
export const routes: readonly StubRoute[] = [
  { handle: () => ({ body: APP_CONFIG_DEFAULTS }), path: '/config' },
];
