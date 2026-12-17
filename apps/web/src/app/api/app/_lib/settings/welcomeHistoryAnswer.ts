import 'server-only';

import type {
  AppConnectionCard,
  AppWelcomeHistory,
  ConnectionService,
  ConnectionSummary,
  WatchProvider,
  WebhookStatus,
} from '@tvseri.es/schemas';

import { CONNECTIONS_COPY } from '@/lib/connections/copy';
import { HOW_IT_WORKS_APP } from '@/lib/connections/howItWorks';
import { serviceOrder } from '@/lib/connections/serviceOrder';
import { factsOf } from '@/lib/connections/serviceState';
import { welcomeNeedingYou } from '@/lib/connections/welcomeNeedingYou';
import type { BroughtInTile } from '@/lib/welcome/broughtIn';
import { fill, WELCOME_COPY } from '@/lib/welcome/copy';
import { unconnectableLine } from '@/lib/welcome/unconnectable';

import {
  CARD_WORDS,
  cardOf,
  MEDIA_SERVER_GROUP,
  walletAnswer,
} from './connectionsAnswer';
import type { PassReads } from './passReads';
import { plexCardAnswer } from './plexAnswer';

/** The step's foot (`passes-spec` §4.1): leaving for Home, and what comes in meanwhile */
const FOOT = {
  home: 'Go to Home',
  keepsComing: 'Your history keeps coming in.',
  skip: 'Skip to Home',
  waiting: 'Nothing comes in until Sync now.',
} as const;

/**
 * Skip to Home before anything is connected; after, Go to Home, with
 * whether anything comes in yet. It leads the step once history comes in
 * and no pass is left to press: no first sync waiting for its Sync now
 */
const footOf = (
  cards: ReadonlyArray<AppConnectionCard>,
  plexConnected: boolean,
): AppWelcomeHistory['foot'] => {
  const linked = cards.filter(({ state }) => state !== 'none');
  if (linked.length === 0 && !plexConnected) {
    return { label: FOOT.skip, line: null, primary: false };
  }
  const flowing =
    plexConnected ||
    linked.some(
      ({ state, sync }) => state === 'on' || (sync?.running ?? null) !== null,
    );
  return {
    label: FOOT.home,
    line: flowing ? FOOT.keepsComing : FOOT.waiting,
    // Never beside "Nothing comes in until Sync now.": a failed first run
    // asks no How far back, yet nothing comes in
    primary: flowing && !cards.some(({ scope }) => scope !== null),
  };
};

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
  broughtIn,
  done,
  notThisShow = {},
  picked,
  plex,
  reads = { passes: {}, plex: null },
  role,
  summaries,
}: Readonly<{
  broughtIn: ReadonlyArray<BroughtInTile>;
  /** Whether the step needs nothing more (`historySettled`) */
  done: boolean;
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
  const order = welcomeOrder(picked);
  const past = order.length - copy.shown;
  const opens = welcomeNeedingYou(order, (id) => factsOf(linked.get(id)));
  const cards = order.map((id) =>
    cardOf(id, linked.get(id), role, reads.passes[id], notThisShow[id]),
  );
  return {
    broughtIn: {
      tiles: [...broughtIn],
      title: fill(copy.broughtIn, { n: broughtIn.length }),
    },
    cards,
    done,
    expand:
      past > 0
        ? { fewer: copy.fewer, more: fill(copy.more, { n: past }) }
        : null,
    foot: footOf(cards, plex?.connected ?? false),
    groups: GROUPS,
    howItWorks: HOW_IT_WORKS_APP,
    opens: opens === '' ? null : opens,
    plex: plex && plexCardAnswer(plex, reads.plex),
    shown: copy.shown,
    unconnectable: unconnectableLine(picked),
    wallet: walletAnswer(order, linked, plex),
    words: CARD_WORDS,
  };
}
