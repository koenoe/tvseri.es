import type { ConnectionService, ConnectionStatus } from '@tvseri.es/schemas';

import type { AppBrand } from './services';

/**
 * The stack (`passes-spec` §1.2), one rule for the app's answers and the
 * web: the linked services in the order given, the member's own as Streaming
 * services has it (owner, 1 and 18 Dec: one order for both pages), and Plex,
 * which isn't a streaming service, after them.
 */
export const walletIds = (
  order: ReadonlyArray<ConnectionService>,
  isLinked: (service: ConnectionService) => boolean,
  plexLinked: boolean,
): AppBrand[] => [
  ...order.filter(isLinked),
  ...(plexLinked ? ['plex' as const] : []),
];

/**
 * The web's wallet: the stack, and the services not linked as rows beside
 * it, in the page's order (Plex not linked has its own section)
 */
export function walletOrder(
  order: ReadonlyArray<ConnectionService>,
  statuses: Readonly<
    Partial<
      Record<ConnectionService, Pick<ConnectionStatus, 'connected'> | null>
    >
  >,
  /** Plex while linked; null while not, or unread */
  plex: object | null = null,
): Readonly<{
  ids: ReadonlyArray<AppBrand>;
  rows: ReadonlyArray<ConnectionService>;
}> {
  const isLinked = (id: ConnectionService) => statuses[id]?.connected === true;
  return {
    ids: walletIds(order, isLinked, plex !== null),
    rows: order.filter((id) => !isLinked(id)),
  };
}
