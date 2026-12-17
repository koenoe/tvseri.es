import type { ConnectionService, ConnectionStatus } from '@tvseri.es/schemas';

import { serviceStateFrom } from './serviceState';
import type { AppBrand } from './services';
import { type WalletFacts, type WalletPlexFacts, walletOf } from './wallet';

/**
 * The web's wallet: the stack the app's answers carry (`walletOf`), and the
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
  front: AppBrand | null;
  ids: ReadonlyArray<AppBrand>;
  rows: ReadonlyArray<ConnectionService>;
}> {
  const linked = order.flatMap((id) => {
    const status = statuses[id];
    return status?.connected ? [[id, status] as const] : [];
  });
  const { front, order: ids } = walletOf(linked, plex);
  return {
    front,
    ids,
    rows: order.filter((id) => statuses[id]?.connected !== true),
  };
}

/**
 * The pass in front on arrival: the one a link asked for, else one with a
 * fault the viewer must fix (signed out, a stopped sync: `appNeedingYou`),
 * else the newest activity. A first sync still to start isn't a fault: its
 * own line says it waits (`passes-spec` s9)
 */
export function walletFront({
  ids,
  needing,
  newest,
  opened,
  statuses,
}: Readonly<{
  ids: ReadonlyArray<AppBrand>;
  needing: AppBrand | '';
  newest: AppBrand | null;
  opened: AppBrand | null;
  statuses: Readonly<
    Partial<Record<ConnectionService, Parameters<typeof serviceStateFrom>[0]>>
  >;
}>): AppBrand | null {
  if (opened !== null) {
    return opened;
  }
  const fault =
    needing !== '' &&
    needing !== 'plex' &&
    ids.includes(needing) &&
    serviceStateFrom(statuses[needing] ?? null, false, 'present') !== 'wait';
  return fault ? needing : newest;
}
