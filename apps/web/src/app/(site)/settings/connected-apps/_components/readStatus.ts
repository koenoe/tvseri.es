import {
  type ConnectionService,
  ConnectionStatusSchema,
} from '@tvseri.es/schemas';

import { readAs } from '@/lib/api/readAs';

/**
 * A service card's status from the site's small JSON route: the pairing's
 * poll and the running sync's poll both read it, never the whole page.
 */
export const readStatus = (service: ConnectionService) =>
  readAs(fetch(`/api/connections/${service}`), ConnectionStatusSchema);
