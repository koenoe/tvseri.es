import 'server-only';

import type { AppPlexCard, WebhookStatus } from '@tvseri.es/schemas';

import { APP_NAMES } from '@/components/brand/appNames';
import { appSurface, plexLook, STATE_DOT } from '@/lib/connections/appState';
import { plexCardPill } from '@/lib/connections/cardPill';
import { plexCardPlan } from '@/lib/connections/plexCard';
import {
  plexSteps,
  STATUS_TEXT,
  whoChoiceOf,
  whoLine,
} from '@/lib/connections/plexCopy';
import { plexStateOf } from '@/lib/connections/plexState';
import { onlyLabel, PLEX_WORDS } from '@/lib/connections/plexWords';
import { PLEX_APP_COLOURS } from '@/lib/connections/services/app';
import { TOKEN_MASK, webhookUrlPrefix } from '@/lib/connections/webhookUrl';
import getBaseUrl from '@/lib/getBaseUrl';

/**
 * Plex's card for the native app, as the web's `PlexPanel` draws it from
 * `plexCardPlan`: the status line by its state, the surface, pill and steps
 * by its look (a pause before any play looks like waiting), the URL up to
 * its token (never the token), and the words of every control, so the app
 * picks no string itself.
 */
export function plexCardAnswer(status: WebhookStatus): AppPlexCard {
  const { panel } = plexCardPlan(status);
  const state = plexStateOf(status);
  const look = plexLook(state, panel.lastReceivedAt !== null);
  const connected = state !== 'none';
  const hasAccount = panel.account !== null;
  const { create, disconnect, newUrl, pause, url, who } = PLEX_WORDS;
  return {
    actions: connected ? { disconnect, newUrl } : null,
    colours: PLEX_APP_COLOURS,
    create: connected ? null : create,
    name: APP_NAMES.plex,
    options: connected
      ? {
          pause: { ...pause, on: panel.paused },
          who: {
            all: who.everyone,
            choice: whoChoiceOf(panel.onlyAccountId),
            lines: {
              all: whoLine('all', hasAccount),
              me: whoLine('me', hasAccount),
            },
            me: {
              accountId: panel.account?.id ?? null,
              label: onlyLabel(panel.account),
            },
            title: who.title,
          },
        }
      : null,
    pill: plexCardPill(look),
    state,
    status: {
      at: state === 'on' ? panel.lastReceivedAt : null,
      dot: STATE_DOT[state],
      strong: state === 'on',
      text: STATUS_TEXT[state],
    },
    // Setting up, or the waiting steps under the URL (`PlexPanel`)
    steps: !connected
      ? [...plexSteps(false)]
      : look === 'wait' || look === 'broken'
        ? [...plexSteps(true)]
        : [],
    surface: appSurface(look),
    url: connected
      ? {
          mask: TOKEN_MASK,
          prefix: webhookUrlPrefix(getBaseUrl(), 'plex'),
          words: url,
        }
      : null,
  };
}
