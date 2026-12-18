import type { ConnectionService, ConnectionStatus } from '@tvseri.es/schemas';

import type { AppBrand } from './services';
import { type WalletFacts, type WalletPlexFacts, walletOf } from './wallet';

/**
 * The web's wallet: the order the app's answers carry too (`walletOf`), and the
 * services not linked as rows beside it, in the page's order (Plex not
 * linked has its own section)
 */
export function walletOrder(
  order: ReadonlyArray<ConnectionService>,
  statuses: Readonly<
    Partial<
      Record<
        ConnectionService,
        (WalletFacts & Pick<ConnectionStatus, 'connected'>) | null
      >
    >
  >,
  /** Plex while linked; null while not, or unread */
  plex: WalletPlexFacts | null = null,
): Readonly<{
  ids: ReadonlyArray<AppBrand>;
  rows: ReadonlyArray<ConnectionService>;
}> {
  const linked = order.flatMap((id) => {
    const status = statuses[id];
    return status?.connected ? [[id, status] as const] : [];
  });
  return {
    ids: walletOf(linked, plex).order,
    rows: order.filter((id) => statuses[id]?.connected !== true),
  };
}
