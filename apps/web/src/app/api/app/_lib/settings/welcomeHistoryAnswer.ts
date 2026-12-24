import 'server-only';

import type { AppWelcomeHistory } from '@tvseri.es/schemas';

import { serviceOrder } from '@/lib/connections/serviceOrder';
import { fill, WELCOME_COPY } from '@/lib/welcome/copy';
import { historyFoot } from '@/lib/welcome/historyFoot';
import { unconnectableLine } from '@/lib/welcome/unconnectable';

import {
  CARD_GROUPS,
  CARD_WORDS,
  type ConnectedApps,
  connectedCards,
} from './connectedCards';

/** The services in the step's order: Your services', never reranked by state */
export const welcomeOrder = (picked: ConnectedApps['picked']) =>
  serviceOrder({}, picked, { manual: false }).order;

/**
 * The welcome's connect step for the app (`HistoryChromiumPanel`): the
 * services that sync by themselves, each Settings' card, Plex's card, and
 * the series brought in. The step folds its cards at `shown`, where the
 * web folds at what fits the window.
 */
export function welcomeHistoryAnswer(apps: ConnectedApps): AppWelcomeHistory {
  const copy = WELCOME_COPY.history;
  const { picked, plex } = apps;
  const { cards, ...shown } = connectedCards(apps, welcomeOrder(picked));
  const past = cards.length - copy.shown;
  return {
    cards,
    expand:
      past > 0
        ? { fewer: copy.fewer, more: fill(copy.more, { n: past }) }
        : null,
    foot: historyFoot(cards, plex?.connected ?? false),
    groups: CARD_GROUPS,
    plex: shown.plex,
    shown: copy.shown,
    unconnectable: unconnectableLine(picked),
    wallet: shown.wallet,
    words: CARD_WORDS,
  };
}
