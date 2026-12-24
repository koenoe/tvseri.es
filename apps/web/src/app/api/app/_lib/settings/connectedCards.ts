import 'server-only';

import {
  type AppConnectedApps,
  type ConnectionService,
  ConnectionSummaryListSchema,
  type WatchProvider,
} from '@tvseri.es/schemas';

import type { ViewerContext } from '@/auth/viewerContext';
import { apiFetch } from '@/lib/api/client';
import { CONNECTIONS_COPY } from '@/lib/connections/copy';
import { loadPlexStatus } from '@/lib/connections/loadPlex';
import { cardOf } from '@/lib/connections/passCard';
import { loadLinkedReads } from '@/lib/connections/passReads';
import { loadPlexReads, plexCardAnswer } from '@/lib/connections/plexPass';
import { PLEX_WORDS } from '@/lib/connections/plexWords';
import { walletIds } from '@/lib/connections/walletOrder';

import { readAppConfig } from '../appConfig';

/**
 * The cards of the services a member can connect, and Plex's, as Settings'
 * Connected apps and the welcome's connect step both show them: one read
 * and one composition, each screen giving its own order and words.
 */

type Picked = ReadonlyArray<Pick<WatchProvider, 'id' | 'name'>>;

/** The cards' own words */
export const CARD_WORDS = {
  done: 'Done',
  unreachable: 'Couldn’t reach tvseri.es. Check your connection and try again.',
} as const;

export const CARD_GROUPS: AppConnectedApps['groups'] = {
  mediaServer: {
    note: PLEX_WORDS.note,
    title: CONNECTIONS_COPY.groups.mediaServer,
  },
  streaming: { title: CONNECTIONS_COPY.groups.streaming },
};

/**
 * What the cards are drawn from: one read of the viewer's links, then a
 * status per linked service the screen offers (its last watched, week and
 * arrivals); nothing linked, nothing more
 */
export async function loadConnectedApps(
  viewer: ViewerContext,
  /** The services the screen has cards for */
  offered: (picked: Picked) => ReadonlyArray<ConnectionService>,
) {
  const { accessToken } = viewer;
  const [config, user, { connections, notThisShow }, plex] = await Promise.all([
    readAppConfig(),
    viewer.user(),
    apiFetch('/me/connections', {
      accessToken,
      schema: ConnectionSummaryListSchema,
    }),
    // a Plex that doesn't answer is a null card, never "not connected"
    loadPlexStatus(accessToken),
  ]);
  // No member found is no services, as Home's and the overview's answers
  // take it; a deleted account already threw AccountGone
  const picked: Picked = user?.watchProviders ?? [];
  const linked = new Map(connections.map((one) => [one.service, one]));
  const [passes, plexReads] = await Promise.all([
    loadLinkedReads(
      accessToken,
      offered(picked).filter((service) => linked.has(service)),
    ),
    loadPlexReads(plex),
  ]);
  return {
    /** Services nobody can connect for now */
    closed: config.connections.closed,
    linked,
    /** Each service's remembered Not this series titles */
    notThisShow,
    passes,
    picked,
    plex,
    plexReads,
    /** Who may Sync now is `canSyncNow`'s call */
    role: user?.role,
  };
}

export type ConnectedApps = Readonly<
  Awaited<ReturnType<typeof loadConnectedApps>>
>;

/**
 * The cards in the screen's order, Plex's card and the stack (`walletIds`).
 * A service closed for now shows only to who already has it.
 */
export function connectedCards(
  { closed, linked, notThisShow, passes, plex, plexReads, role }: ConnectedApps,
  order: ReadonlyArray<ConnectionService>,
): Pick<AppConnectedApps, 'cards' | 'plex' | 'wallet'> {
  const open = order.filter((id) => linked.has(id) || !closed.includes(id));
  return {
    cards: open.map((id) =>
      cardOf(id, linked.get(id), role, passes[id], {
        notThisShow: notThisShow[id],
      }),
    ),
    plex: plex && plexCardAnswer(plex, plexReads),
    wallet: {
      order: walletIds(open, (id) => linked.has(id), plex?.connected ?? false),
    },
  };
}
