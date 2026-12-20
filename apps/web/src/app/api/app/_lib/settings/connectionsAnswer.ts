import 'server-only';

import {
  type AppConnectedApps,
  type AppConnectionLinkReply,
  CONNECTION_SERVICES,
  CONNECTION_SIGN_IN,
  type ConnectionLinkReply,
  type ConnectionService,
  type ConnectionSummary,
  type WebhookStatus,
} from '@tvseri.es/schemas';
import {
  connectedAppsMoment,
  connectedAppsSummary,
  connectedAppsText,
  type ServiceStatuses,
} from '@/lib/connections/connectedAppsLine';
import { CONNECTIONS_COPY, CONNECTIONS_LEDE } from '@/lib/connections/copy';
import { HOW_IT_WORKS_APP } from '@/lib/connections/howItWorks';
import { cardOf } from '@/lib/connections/passCard';
import type { PassReads } from '@/lib/connections/passReads';
import { plexCardAnswer } from '@/lib/connections/plexPass';
import { PLEX_WORDS } from '@/lib/connections/plexWords';
import { serviceOrder } from '@/lib/connections/serviceOrder';
import { factsOf } from '@/lib/connections/serviceState';
import { connectedService } from '@/lib/connections/services';
import { walletOf } from '@/lib/connections/wallet';
import { linkFailureText } from '@/lib/extension/extension';
/**
 * Connected apps for the native app: the web page's rules (`ServiceCards`,
 * each `ServicePanel`), decided here and handed over worded. Read from the
 * API's one list of the viewer's links (`GET /me/connections`), not a status
 * per service: the closed cards need nothing more.
 */

/** The cards' own words, in Settings and the welcome alike */
export const CARD_WORDS = {
  done: 'Done',
  unreachable: 'Couldn’t reach tvseri.es. Check your connection and try again.',
} as const;

const WORDS: AppConnectedApps['words'] = {
  done: CARD_WORDS.done,
  more: 'More you can connect',
  unreachable: CARD_WORDS.unreachable,
};

/** Plex's group, in Settings and the welcome alike */
export const MEDIA_SERVER_GROUP: AppConnectedApps['groups']['mediaServer'] = {
  note: PLEX_WORDS.note,
  title: CONNECTIONS_COPY.groups.mediaServer,
};

const GROUPS: AppConnectedApps['groups'] = {
  mediaServer: MEDIA_SERVER_GROUP,
  streaming: { title: CONNECTIONS_COPY.groups.streaming },
};

/**
 * The stack (`walletOf`): the linked services in the page's order, and Plex
 * while linked
 */
export const walletAnswer = (
  order: ReadonlyArray<ConnectionService>,
  linked: ReadonlyMap<ConnectionService, ConnectionSummary>,
  plex: WebhookStatus | null,
): AppConnectedApps['wallet'] => {
  const wallet = walletOf(
    order.flatMap((id) => {
      const summary = linked.get(id);
      return summary ? [[id, summary] as const] : [];
    }),
    plex?.connected ? plex : null,
  );
  return { front: wallet.front, order: [...wallet.order] };
};

/**
 * The services the app offers, in their order: one closed for now
 * (`connections.closed` in the app's config) only to who already has it
 */
export const openServices = (
  order: ReadonlyArray<ConnectionService>,
  closed: ReadonlyArray<string>,
  linked: Readonly<{ has: (service: ConnectionService) => boolean }>,
) => order.filter((id) => linked.has(id) || !closed.includes(id));

/** The page's answer, from the member's services and their links */
export function connectionsAnswer(
  /** The member's services (Your services), in their order */
  providers: ReadonlyArray<Readonly<{ id: number; name: string }>>,
  summaries: ReadonlyArray<ConnectionSummary>,
  /** Plex's status, for its card and the Settings line; null when it didn't answer */
  plex: WebhookStatus | null,
  /** The viewer's role: who may Sync now is `canSyncNow`'s call */
  role?: string,
  /** Each linked pass's reads, and Plex's (`loadLinkedReads`, `loadPlexReads`) */
  reads: Readonly<{
    passes: Readonly<Partial<Record<ConnectionService, PassReads | null>>>;
    plex: PassReads | null;
  }> = { passes: {}, plex: null },
  /** Each service's remembered Not this series titles (the link list's) */
  notThisShow: Readonly<Partial<Record<ConnectionService, number>>> = {},
  /** Services nobody can connect for now (the app's config) */
  closed: ReadonlyArray<string> = [],
): AppConnectedApps {
  const linked = new Map(summaries.map((one) => [one.service, one]));
  const statuses: ServiceStatuses = Object.fromEntries(
    CONNECTION_SERVICES.map((id) => [id, factsOf(linked.get(id))]),
  );
  const order = openServices(
    serviceOrder(statuses, providers).order,
    closed,
    linked,
  );
  const summary = connectedAppsSummary(plex, statuses);
  const moment = connectedAppsMoment(summary, plex);
  return {
    cards: order.map((id) =>
      cardOf(id, linked.get(id), role, reads.passes[id], {
        notThisShow: notThisShow[id],
      }),
    ),
    groups: GROUPS,
    howItWorks: HOW_IT_WORKS_APP,
    lede: CONNECTIONS_LEDE,
    plex: plex && plexCardAnswer(plex, reads.plex),
    summary: connectedAppsText(summary),
    summaryAt: moment && { ...moment, style: 'time-first' },
    wallet: walletAnswer(order, linked, plex),
    words: WORDS,
  };
}

type Refusal = Extract<ConnectionLinkReply, Readonly<{ ok: false }>>['reason'];

/**
 * A link refused, in the app's words: the extension popup's where they name
 * neither the extension nor a browser, the app's own where they would
 */
export function linkRefusal(
  service: ConnectionService,
  reason: Refusal,
): AppConnectionLinkReply {
  const { name } = connectedService(service);
  const { site } = CONNECTION_SIGN_IN[service];
  const notice =
    reason === 'signed-out'
      ? `${name} didn’t accept this sign-in. Finish signing in on ${site}, then press Done.`
      : linkFailureText({ name, site })[reason];
  return { notice, ok: false, profile: null };
}
