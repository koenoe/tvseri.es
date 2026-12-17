import 'server-only';

import type {
  AppWelcomeHistory,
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

import { CARD_WORDS, cardOf, MEDIA_SERVER_GROUP } from './connectionsAnswer';
import { plexCardAnswer } from './plexAnswer';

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
  picked,
  plex,
  role,
  summaries,
}: Readonly<{
  broughtIn: ReadonlyArray<BroughtInTile>;
  /** Whether the step needs nothing more (`historySettled`) */
  done: boolean;
  /** The member's services as saved, in their order */
  picked: ReadonlyArray<Pick<WatchProvider, 'id' | 'name'>>;
  /** Plex's status; null when it didn't answer */
  plex: WebhookStatus | null;
  role: string | undefined;
  summaries: ReadonlyArray<ConnectionSummary>;
}>): AppWelcomeHistory {
  const copy = WELCOME_COPY.history;
  const linked = new Map(summaries.map((one) => [one.service, one]));
  const order = welcomeOrder(picked);
  const past = order.length - copy.shown;
  const opens = welcomeNeedingYou(order, (id) => factsOf(linked.get(id)));
  return {
    broughtIn: {
      tiles: [...broughtIn],
      title: fill(copy.broughtIn, { n: broughtIn.length }),
    },
    cards: order.map((id) => cardOf(id, linked.get(id), role)),
    done,
    expand:
      past > 0
        ? { fewer: copy.fewer, more: fill(copy.more, { n: past }) }
        : null,
    groups: GROUPS,
    howItWorks: HOW_IT_WORKS_APP,
    opens: opens === '' ? null : opens,
    plex: plex && plexCardAnswer(plex),
    shown: copy.shown,
    unconnectable: unconnectableLine(picked),
    words: CARD_WORDS,
  };
}
