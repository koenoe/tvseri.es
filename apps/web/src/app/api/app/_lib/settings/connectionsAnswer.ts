import 'server-only';

import {
  type AppConnectedApps,
  type AppConnectionLinkReply,
  CONNECTION_SERVICES,
  CONNECTION_SIGN_IN,
  type ConnectionLinkReply,
  type ConnectionService,
} from '@tvseri.es/schemas';
import {
  connectedAppsMoment,
  connectedAppsSummary,
  connectedAppsText,
  type ServiceStatuses,
} from '@/lib/connections/connectedAppsLine';
import { CONNECTIONS_LEDE } from '@/lib/connections/copy';
import { HOW_IT_WORKS_APP } from '@/lib/connections/howItWorks';
import { serviceOrder } from '@/lib/connections/serviceOrder';
import { factsOf } from '@/lib/connections/serviceState';
import { connectedService } from '@/lib/connections/services';
import { linkFailureText } from '@/lib/extension/extension';

import {
  CARD_GROUPS,
  CARD_WORDS,
  type ConnectedApps,
  connectedCards,
} from './connectedCards';

/**
 * Connected apps for the native app: the web page's rules (`ServiceCards`,
 * each `ServicePanel`), decided here and handed over worded
 */
export function connectionsAnswer(apps: ConnectedApps): AppConnectedApps {
  const { linked, picked, plex } = apps;
  const statuses: ServiceStatuses = Object.fromEntries(
    CONNECTION_SERVICES.map((id) => [id, factsOf(linked.get(id))]),
  );
  const shown = connectedCards(apps, serviceOrder(statuses, picked).order);
  const summary = connectedAppsSummary(plex, statuses);
  const moment = connectedAppsMoment(summary, plex);
  return {
    cards: shown.cards,
    groups: CARD_GROUPS,
    howItWorks: HOW_IT_WORKS_APP,
    lede: CONNECTIONS_LEDE,
    plex: shown.plex,
    summary: connectedAppsText(summary),
    summaryAt: moment && { ...moment, style: 'time-first' },
    wallet: shown.wallet,
    words: {
      done: CARD_WORDS.done,
      more: 'More you can connect',
      unreachable: CARD_WORDS.unreachable,
    },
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
