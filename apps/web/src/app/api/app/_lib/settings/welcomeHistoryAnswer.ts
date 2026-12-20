import 'server-only';

import type {
  AppWelcomeHistory,
  ConnectionService,
  ConnectionSummary,
  WatchProvider,
  WebhookStatus,
} from '@tvseri.es/schemas';

import { CONNECTIONS_COPY } from '@/lib/connections/copy';
import { cardOf } from '@/lib/connections/passCard';
import type { PassReads } from '@/lib/connections/passReads';
import { plexCardAnswer } from '@/lib/connections/plexPass';
import { serviceOrder } from '@/lib/connections/serviceOrder';
import { factsOf } from '@/lib/connections/serviceState';
import { welcomeNeedingYou } from '@/lib/connections/welcomeNeedingYou';
import { fill, WELCOME_COPY } from '@/lib/welcome/copy';
import { historyFoot } from '@/lib/welcome/historyFoot';
import { unconnectableLine } from '@/lib/welcome/unconnectable';

import {
  CARD_WORDS,
  MEDIA_SERVER_GROUP,
  openServices,
  walletAnswer,
} from './connectionsAnswer';

const GROUPS: AppWelcomeHistory['groups'] = {
  mediaServer: MEDIA_SERVER_GROUP,
  streaming: { title: CONNECTIONS_COPY.groups.streaming },
};

/** The services in the step's order: Your services', never reranked by state */
export const welcomeOrder = (
  picked: ReadonlyArray<Pick<WatchProvider, 'id' | 'name'>>,
) => serviceOrder({}, picked, { manual: false }).order;

/**
 * The welcome's connect step for the app (`HistoryChromiumPanel`): the
 * services that sync by themselves, each Settings' card, Plex's card, and
 * the series brought in. The step folds its cards at `shown`, where the
 * web folds at what fits the window.
 */
export function welcomeHistoryAnswer({
  closed = [],
  notThisShow = {},
  picked,
  plex,
  reads = { passes: {}, plex: null },
  role,
  summaries,
}: Readonly<{
  /** Services nobody can connect for now (the app's config) */
  closed?: ReadonlyArray<string>;
  /** Each service's remembered Not this series titles (the link list's) */
  notThisShow?: Readonly<Partial<Record<ConnectionService, number>>>;
  /** The member's services as saved, in their order */
  picked: ReadonlyArray<Pick<WatchProvider, 'id' | 'name'>>;
  /** Plex's status; null when it didn't answer */
  plex: WebhookStatus | null;
  /** Each linked pass's reads, and Plex's */
  reads?: Readonly<{
    passes: Readonly<Partial<Record<ConnectionService, PassReads | null>>>;
    plex: PassReads | null;
  }>;
  role: string | undefined;
  summaries: ReadonlyArray<ConnectionSummary>;
}>): AppWelcomeHistory {
  const copy = WELCOME_COPY.history;
  const linked = new Map(summaries.map((one) => [one.service, one]));
  const order = openServices(welcomeOrder(picked), closed, linked);
  const past = order.length - copy.shown;
  const opens = welcomeNeedingYou(order, (id) => factsOf(linked.get(id)));
  const cards = order.map((id) =>
    cardOf(id, linked.get(id), role, reads.passes[id], {
      notThisShow: notThisShow[id],
    }),
  );
  return {
    cards,
    expand:
      past > 0
        ? { fewer: copy.fewer, more: fill(copy.more, { n: past }) }
        : null,
    foot: historyFoot(cards, plex?.connected ?? false),
    groups: GROUPS,
    opens: opens === '' ? null : opens,
    plex: plex && plexCardAnswer(plex, reads.plex),
    shown: copy.shown,
    unconnectable: unconnectableLine(picked),
    wallet: walletAnswer(order, linked, plex),
    words: CARD_WORDS,
  };
}
