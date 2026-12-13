import {
  CONNECTION_SERVICES,
  type ConnectionService,
  type ConnectionStatus,
} from '@tvseri.es/schemas';
import type { AppBrand } from '@/components/brand/appNames';
import { serviceStateFrom } from '@/lib/connections/serviceState';
import { syncStopped } from '@/lib/connections/syncState';

type Facts = Pick<ConnectionStatus, 'connected' | 'lastSyncedAt' | 'status'> &
  Partial<Pick<ConnectionStatus, 'sync'>>;

/**
 * The card that opens on its own: the first service (in `CONNECTION_SERVICES`
 * order) the service signed out, whose sync stopped, or whose first sync is
 * still to start. Otherwise none: every card starts closed, so the
 * placeholders (headers only) match and the page never moves as it streams
 * in. The web's page asks it as it loads (`_data/appNeedingYou`) and the
 * native app is handed it with its cards (`AppConnectedAppsSchema.
 * needingYou`), so both open the same one.
 */
export function appNeedingYou(
  statuses: Readonly<Partial<Record<ConnectionService, Facts | null>>>,
): AppBrand | '' {
  const needs = CONNECTION_SERVICES.find((service) => {
    const status = statuses[service] ?? null;
    // A linked state never asks the extension: any answer will do
    const state = serviceStateFrom(status, false, 'present');
    return (
      status?.connected &&
      (state === 'signed-out' ||
        state === 'wait' ||
        syncStopped(status.sync ?? null))
    );
  });
  return needs ?? '';
}

/**
 * `?app=`: the card a link asked for (History's tag: "open Netflix in
 * Connected apps"), a connectable service or Plex; anything else asks for
 * none, and the card that needs the viewer opens instead
 */
export function appAsked(
  value: string | ReadonlyArray<string> | undefined,
): AppBrand | null {
  const first = Array.isArray(value) ? value[0] : value;
  return first === 'plex' ||
    CONNECTION_SERVICES.some((service) => service === first)
    ? (first as AppBrand)
    : null;
}
