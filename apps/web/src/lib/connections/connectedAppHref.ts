import type { ConnectionService } from '@tvseri.es/schemas';

/**
 * Connected apps with one card open (`?app=`, HS Final decision 9): where a
 * History source tag, the Home sync note and a Your services row lead
 */
export const connectedAppHref = (app: ConnectionService | 'plex'): string =>
  `/settings/connected-apps?app=${app}`;
